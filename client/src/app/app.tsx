import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ErrorState, Loading } from '@/components/common';
import { Button } from '@/components/ui/button';
import { enterDemo } from '@/data/demo';
import { errorMessage, sessionExpiredEvent } from '@/data/remote';
import { demoMode, source } from '@/data/source';
import type { Command, Role, Session } from '@/data/types';
import { AppLayout } from './layout';
import { navItems, visibleItem } from './navigation';
import { useWorkspace, WorkspaceState } from './workspace';

const Dashboard = lazy(() =>
  import('@/features/dashboard').then((module) => ({ default: module.Dashboard })),
);
const Login = lazy(() => import('./login').then((module) => ({ default: module.Login })));

const Players = lazy(() => import('@/features/players').then((module) => ({ default: module.Players })));
const PlayerProfile = lazy(() =>
  import('@/features/players').then((module) => ({ default: module.PlayerProfile })),
);
const Teams = lazy(() => import('@/features/directories').then((module) => ({ default: module.Teams })));
const TeamDetails = lazy(() =>
  import('@/features/directories').then((module) => ({ default: module.TeamDetails })),
);
const Directory = lazy(() =>
  import('@/features/directories').then((module) => ({ default: module.Directory })),
);
const Calendar = lazy(() => import('@/features/schedule').then((module) => ({ default: module.Calendar })));
const Attendance = lazy(() =>
  import('@/features/schedule').then((module) => ({ default: module.Attendance })),
);
const Development = lazy(() =>
  import('@/features/development').then((module) => ({ default: module.Development })),
);
const Matches = lazy(() => import('@/features/matches').then((module) => ({ default: module.Matches })));
const Finance = lazy(() => import('@/features/finance').then((module) => ({ default: module.Finance })));
const Reports = lazy(() => import('@/features/insights').then((module) => ({ default: module.Reports })));
const Announcements = lazy(() =>
  import('@/features/insights').then((module) => ({ default: module.Announcements })),
);
const Settings = lazy(() => import('@/features/insights').then((module) => ({ default: module.Settings })));

class ErrorBoundary extends Component<{ children: ReactNode; resetOn: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(previous: { resetOn: string }) {
    if (previous.resetOn !== this.props.resetOn && this.state.failed) this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? (
      <ErrorState
        title="This screen could not open"
        text="Reload the page to try again."
        retry={() => window.location.reload()}
      />
    ) : (
      this.props.children
    );
  }
}

function RouteGate({ base, children }: { base: string; children: ReactNode }) {
  const { user } = useWorkspace();
  const item = navItems.find(({ path }) => path === base);
  if (!item || !visibleItem(item, user.role))
    return <RouteMessage title="Access restricted" text="Your current role cannot open this page." />;
  return children;
}

function RouteMessage({ title, text }: { title: string; text: string }) {
  return (
    <div className="route-message">
      <h1>{title}</h1>
      <p>{text}</p>
      <Button asChild>
        <Link to="/">Back to overview</Link>
      </Button>
    </div>
  );
}

function WorkspaceRoutes({
  user,
  onRole,
  onLogout,
}: {
  user: Session;
  onRole: (role: Role) => void;
  onLogout: () => void;
}) {
  const client = useQueryClient();
  const location = useLocation();
  const workKey = ['workspace', user.id, user.role];
  const noticeKey = ['notifications', user.id, user.role];
  const workspace = useQuery({ queryKey: workKey, queryFn: source.workspace });
  const notifications = useQuery({ queryKey: noticeKey, queryFn: source.notifications });
  const mutation = useMutation({
    mutationFn: source.change,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: workKey }),
        client.invalidateQueries({ queryKey: noticeKey }),
      ]);
    },
  });

  async function run(command: Command, success?: string) {
    try {
      await mutation.mutateAsync(command);
      if (success) toast.success(success);
      return true;
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    }
  }

  if (workspace.isPending)
    return (
      <main className="content">
        <Loading />
      </main>
    );
  if (workspace.isError)
    return (
      <main className="content">
        <ErrorState
          title="Workspace could not load"
          text={errorMessage(workspace.error)}
          retry={() => workspace.refetch()}
        />
        <Button className="standalone" variant="outline" onClick={onLogout}>
          Sign out
        </Button>
      </main>
    );
  const gate = (path: string, element: ReactNode) => <RouteGate base={path}>{element}</RouteGate>;
  return (
    <WorkspaceState.Provider
      value={{
        user,
        work: workspace.data,
        notices: notifications.data ?? [],
        pending: mutation.isPending,
        run,
      }}
    >
      <ErrorBoundary resetOn={location.pathname}>
        <Suspense
          fallback={
            <main className="content">
              <Loading />
            </main>
          }
        >
          <Routes>
            <Route element={<AppLayout onRole={onRole} onLogout={onLogout} />}>
              <Route index element={<Dashboard />} />
              <Route path="players" element={gate('/players', <Players />)} />
              <Route path="players/:id" element={gate('/players', <PlayerProfile />)} />
              <Route path="profile" element={gate('/profile', <PlayerProfile family />)} />
              <Route path="teams" element={gate('/teams', <Teams />)} />
              <Route path="teams/:id" element={gate('/teams', <TeamDetails />)} />
              <Route path="coaches" element={gate('/coaches', <Directory kind="coach" />)} />
              <Route path="guardians" element={gate('/guardians', <Directory kind="guardian" />)} />
              <Route path="facilities" element={gate('/facilities', <Directory kind="facility" />)} />
              <Route path="calendar" element={gate('/calendar', <Calendar />)} />
              <Route path="attendance" element={gate('/attendance', <Attendance />)} />
              <Route path="development" element={gate('/development', <Development />)} />
              <Route path="matches" element={gate('/matches', <Matches />)} />
              <Route path="finance" element={gate('/finance', <Finance />)} />
              <Route path="reports" element={gate('/reports', <Reports />)} />
              <Route path="announcements" element={gate('/announcements', <Announcements />)} />
              <Route path="settings" element={gate('/settings', <Settings />)} />
              <Route
                path="*"
                element={<RouteMessage title="Page not found" text="The requested page may have moved." />}
              />
            </Route>
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </WorkspaceState.Provider>
  );
}

export function App() {
  const client = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [loginError, setLoginError] = useState('');
  const session = useQuery({ queryKey: ['session'], queryFn: source.getSession, staleTime: Infinity });
  const login = useMutation({ mutationFn: source.login });

  useEffect(() => {
    const expired = () => {
      client.setQueryData(['session'], null);
      client.removeQueries({ queryKey: ['workspace'] });
      client.removeQueries({ queryKey: ['notifications'] });
      toast.info('Your session expired. Sign in to continue.');
    };
    window.addEventListener(sessionExpiredEvent, expired);
    return () => window.removeEventListener(sessionExpiredEvent, expired);
  }, [client]);

  function chooseRole(role: Role) {
    if (!demoMode) return;
    client.setQueryData(['session'], enterDemo(role));
    client.removeQueries({ queryKey: ['workspace'] });
    client.removeQueries({ queryKey: ['notifications'] });
  }

  async function logout() {
    try {
      await source.logout();
    } catch (error) {
      toast.error(errorMessage(error));
    }
    client.setQueryData(['session'], null);
    client.removeQueries({ queryKey: ['workspace'] });
    client.removeQueries({ queryKey: ['notifications'] });
    navigate('/login', { replace: true });
  }

  if (session.isPending)
    return (
      <main className="content">
        <Loading />
      </main>
    );
  if (session.isError && location.pathname !== '/login')
    return (
      <main className="content">
        <ErrorState
          title="Could not connect to PitchPro"
          text={errorMessage(session.error)}
          retry={() => session.refetch()}
        />
        <Button variant="outline" className="standalone" asChild>
          <Link to="/login">Go to sign in</Link>
        </Button>
      </main>
    );
  if (!session.data) {
    if (location.pathname !== '/login')
      return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
    const original = (location.state as { from?: string } | null)?.from;
    const next = original?.startsWith('/') && !original.startsWith('//') ? original : '/';
    return (
      <Suspense
        fallback={
          <main className="content">
            <Loading />
          </main>
        }
      >
        <Login
          onEnter={(role) => {
            chooseRole(role);
            navigate(next, { replace: true });
          }}
          onLogin={async (credentials) => {
            setLoginError('');
            try {
              client.setQueryData(['session'], await login.mutateAsync(credentials));
              navigate(next, { replace: true });
            } catch (error) {
              setLoginError(errorMessage(error));
            }
          }}
          error={loginError}
          pending={login.isPending}
        />
      </Suspense>
    );
  }
  if (location.pathname === '/login') return <Navigate to="/" replace />;
  return (
    <WorkspaceRoutes
      key={`${session.data.id}:${session.data.role}`}
      user={session.data}
      onRole={chooseRole}
      onLogout={logout}
    />
  );
}
