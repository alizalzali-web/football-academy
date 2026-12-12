import axios, { isAxiosError } from 'axios';
import type { Command, Notice, Session, Workspace, WorkspaceSource } from './types';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';
const auth = axios.create({ baseURL, withCredentials: true, timeout: 12000 });
const api = axios.create({ baseURL, timeout: 12000 });
let accessToken = '';
let renewal: Promise<void> | undefined;

type AuthResponse = { accessToken: string };
type Problem = { detail?: string; title?: string; errors?: Record<string, string[]> };

export const sessionExpiredEvent = 'pitchpro:session-expired';

export function errorMessage(error: unknown) {
  if (!isAxiosError<Problem>(error)) return error instanceof Error ? error.message : 'Something went wrong.';
  const problem = error.response?.data;
  if (!error.response) return 'The API could not be reached. Check the connection and try again.';
  const fields = problem?.errors ? Object.values(problem.errors).flat().join(' ') : '';
  return fields || problem?.detail || problem?.title || `Request failed (${error.response.status}).`;
}

async function authPost<T>(path: string, data?: unknown) {
  const {
    data: { requestToken },
  } = await auth.get<{ requestToken: string }>('/auth/antiforgery');
  return (await auth.post<T>(path, data, { headers: { 'X-CSRF-TOKEN': requestToken } })).data;
}

function renew() {
  if (!renewal) {
    const rotate = async () => {
      accessToken = (await authPost<AuthResponse>('/auth/refresh')).accessToken;
    };
    const rotation = async () => {
      if (navigator.locks) await navigator.locks.request('pitchpro-session-refresh', rotate);
      else await rotate();
    };
    renewal = rotation().finally(() => {
      renewal = undefined;
    });
  }
  return renewal;
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.set('Authorization', `Bearer ${accessToken}`);
  return config;
});

async function authenticated<T>(request: () => Promise<T>) {
  try {
    return await request();
  } catch (error) {
    if (!isAxiosError(error) || error.response?.status !== 401) throw error;
    try {
      await renew();
    } catch (refreshError) {
      if (isAxiosError(refreshError) && [401, 403].includes(refreshError.response?.status ?? 0)) {
        accessToken = '';
        window.dispatchEvent(new Event(sessionExpiredEvent));
      }
      throw refreshError;
    }
    return request();
  }
}

async function write(command: Command) {
  const recordPaths = {
    team: 'teams',
    coach: 'coaches',
    guardian: 'guardians',
    facility: 'facilities',
    plan: 'membership-plans',
  };
  const update = (path: string, id: string | undefined, value: unknown) =>
    id ? api.put(`${path}/${encodeURIComponent(id)}`, value) : api.post(path, value);
  switch (command.type) {
    case 'player.save':
      return update('/players', command.id, command.value);
    case 'player.archive':
      return api.post(`/players/${command.id}/archive`);
    case 'entity.save':
      return update(`/${recordPaths[command.record.kind]}`, command.id, command.record.value);
    case 'event.save': {
      const paths = {
        Training: 'training-sessions',
        Match: 'matches',
        Booking: 'facility-bookings',
        Maintenance: 'maintenance-holds',
      };
      return update(`/${paths[command.value.type]}`, command.id, command.value);
    }
    case 'event.cancel':
      return api.post(`/calendar/events/${command.id}/cancel`);
    case 'attendance.save':
      return api.put(`/training-sessions/${command.id}/attendance`, command.value);
    case 'evaluation.add':
      return api.post(`/players/${command.value.playerId}/evaluations`, command.value);
    case 'goal.save':
      return update(`/players/${command.value.playerId}/development-goals`, command.id, command.value);
    case 'match.save':
      return api.put(`/matches/${command.id}/participation`, {
        ...command.value,
        finalize: command.finalize,
      });
    case 'membership.add':
      return api.post('/player-memberships', command.value);
    case 'invoice.add':
      return api.post('/invoices', {
        ...command.value,
        subtotal: (command.value.subtotal / 100).toFixed(2),
        discount: (command.value.discount / 100).toFixed(2),
      });
    case 'payment.add':
      return api.post(`/invoices/${command.id}/payments`, {
        ...command.value,
        amount: (command.value.amount / 100).toFixed(2),
        requestId: command.requestId,
      });
    case 'payment.reverse':
      return api.post(`/payments/${command.id}/reversals`, { reason: command.reason });
    case 'announcement.add':
      return api.post('/announcements', command.value);
    case 'notice.read':
      return api.put(`/notifications/${command.id}/read-status`, { read: true });
    case 'settings.save':
      return api.put('/academy-settings', command.value);
  }
}

export const remoteSource: WorkspaceSource = {
  async getSession() {
    try {
      if (!accessToken) await renew();
      return (await api.get<Session>('/me')).data;
    } catch (error) {
      if (isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) return null;
      throw error;
    }
  },
  async login(credentials) {
    accessToken = (await authPost<AuthResponse>('/auth/login', credentials)).accessToken;
    return (await api.get<Session>('/me')).data;
  },
  async logout() {
    try {
      await authPost('/auth/logout');
    } finally {
      accessToken = '';
    }
  },
  async workspace() {
    return authenticated(async () => (await api.get<Workspace>('/workspace')).data);
  },
  async notifications() {
    return authenticated(async () => (await api.get<Notice[]>('/notifications')).data);
  },
  async change(command) {
    await authenticated(() => write(command));
  },
};
