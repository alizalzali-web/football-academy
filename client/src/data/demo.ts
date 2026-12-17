import { demoSessions, seedWorkspace } from './seed';
import { ageOn, balance, dateKey, hasConflict, permittedAge } from './selectors';
import {
  roleLabels,
  type Activity,
  type Command,
  type EntityDraft,
  type Notice,
  type Role,
  type Session,
  type Workspace,
  type WorkspaceSource,
} from './types';

const workspaceKey = 'pitchpro.demo.barcelona.workspace.v1';
const sessionKey = 'pitchpro.demo.session.v1';
const noticeKey = 'pitchpro.demo.barcelona.read.v1';

function getRole() {
  const stored = sessionStorage.getItem(sessionKey);
  if (stored === null) return 'administrator';
  return Object.hasOwn(demoSessions, stored) ? (stored as Role) : null;
}

function readWorkspace(): Workspace {
  const stored = localStorage.getItem(workspaceKey);
  if (stored) return JSON.parse(stored) as Workspace;
  const initial = seedWorkspace();
  localStorage.setItem(workspaceKey, JSON.stringify(initial));
  return initial;
}

export function enterDemo(role: Role) {
  sessionStorage.setItem(sessionKey, role);
  return demoSessions[role];
}

export function scopeWorkspace(workspace: Workspace, session: Session): Workspace {
  const { role } = session;
  if (role === 'administrator') return workspace;
  const isFamily = role === 'player' || role === 'guardian';
  const finance = role === 'finance';
  const playerIds = new Set(session.playerIds ?? []);
  const linked = isFamily ? workspace.players.filter((player) => playerIds.has(player.id)) : [];
  const teams = workspace.teams.filter(
    (team) =>
      finance ||
      (role === 'coach'
        ? team.coachId === session.coachId || team.assistantIds.includes(session.coachId ?? '')
        : linked.some((player) => player.teamId === team.id)),
  );
  const teamIds = new Set(teams.map((team) => team.id));
  const players = workspace.players
    .filter((player) => finance || (isFamily ? playerIds.has(player.id) : teamIds.has(player.teamId)))
    .map((player) => ({ ...player, guardianIds: [], emergency: '', email: isFamily ? player.email : '' }));
  const visiblePlayers = new Set(players.map((player) => player.id));
  const attendance = finance
    ? []
    : workspace.attendance.filter((record) => visiblePlayers.has(record.playerId));
  const eventsWithAttendance = new Set(attendance.map((record) => record.eventId));
  const events = finance
    ? []
    : workspace.events.filter(
        (event) =>
          teamIds.has(event.teamId) ||
          (isFamily &&
            (eventsWithAttendance.has(event.id) || event.rosterIds?.some((id) => visiblePlayers.has(id)))),
      );
  const eventIds = new Set(events.map((event) => event.id));
  const invoiceAccess = finance || role === 'guardian';
  const invoices = invoiceAccess
    ? workspace.invoices.filter((invoice) => visiblePlayers.has(invoice.playerId))
    : [];
  const invoiceIds = new Set(invoices.map((invoice) => invoice.id));
  return {
    ...workspace,
    players,
    teams,
    attendance,
    events,
    invoices,
    guardians: [],
    activity: [],
    coaches: finance
      ? []
      : workspace.coaches
          .filter((coach) =>
            teams.some((team) => team.coachId === coach.id || team.assistantIds.includes(coach.id)),
          )
          .map((coach) => ({ ...coach, email: '' })),
    facilities: finance ? [] : workspace.facilities,
    plans: invoiceAccess ? workspace.plans : [],
    memberships: invoiceAccess
      ? workspace.memberships.filter((membership) => visiblePlayers.has(membership.playerId))
      : [],
    payments: invoiceAccess ? workspace.payments.filter((payment) => invoiceIds.has(payment.invoiceId)) : [],
    evaluations: finance
      ? []
      : workspace.evaluations.filter((evaluation) => visiblePlayers.has(evaluation.playerId)),
    goals: finance ? [] : workspace.goals.filter((goal) => visiblePlayers.has(goal.playerId)),
    matches: finance
      ? []
      : workspace.matches
          .filter((match) => eventIds.has(match.eventId))
          .map((match) => ({
            ...match,
            lineup: isFamily
              ? match.lineup.filter((entry) => visiblePlayers.has(entry.playerId))
              : match.lineup,
          })),
    announcements: workspace.announcements.filter(
      (item) =>
        item.audience === 'Academy' ||
        (item.audience === 'Role' && item.target === role) ||
        (item.audience === 'Team' && teamIds.has(item.target) && !finance),
    ),
  };
}

function assertDom(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function upsert<T extends { id: string }>(items: T[], value: T): T[] {
  return items.some((item) => item.id === value.id)
    ? items.map((item) => (item.id === value.id ? value : item))
    : [value, ...items];
}

function saveEntity(work: Workspace, record: EntityDraft, id: string) {
  switch (record.kind) {
    case 'team': {
      assertDom(
        work.players.filter((p) => p.active && p.teamId === id).length <= record.value.capacity,
        'Capacity is lower than the current roster.',
      );
      work.teams = upsert(work.teams, { id, ...record.value });
      break;
    }
    case 'coach':
      work.coaches = upsert(work.coaches, { id, ...record.value });
      break;
    case 'guardian':
      work.guardians = upsert(work.guardians, { id, ...record.value });
      break;
    case 'facility':
      work.facilities = upsert(work.facilities, { id, ...record.value });
      break;
    case 'plan':
      work.plans = upsert(work.plans, { id, ...record.value });
      break;
  }
}

export function applyCommand(workspace: Workspace, session: Session, command: Command): Workspace {
  const work = structuredClone(workspace);
  const visible = scopeWorkspace(work, session);
  const { role } = session;
  const admin = role === 'administrator';
  const coach = role === 'coach';
  const finance = admin || role === 'finance';
  const now = new Date().toISOString();
  const id = () => crypto.randomUUID();
  const log = (title: string, detail: string, kind: Activity['kind']) =>
    work.activity.unshift({ id: id(), title, detail, date: now, actor: session.name, kind });
  const hasTeam = (teamId: string) => admin || visible.teams.some((team) => team.id === teamId);
  const canCoach = (playerId: string) =>
    admin || (coach && visible.players.some((player) => player.id === playerId && player.active));

  switch (command.type) {
    case 'player.save': {
      assertDom(admin, 'Player registration requires an administrator.');
      const value = command.value;
      const player = work.players.find((item) => item.id === command.id);
      const team = work.teams.find((item) => item.id === value.teamId);
      assertDom(
        value.dob <= dateKey() && Number.isFinite(ageOn(value.dob, dateKey())),
        'Enter a valid birth date.',
      );
      assertDom(
        ageOn(value.dob, dateKey()) >= 18 ||
          value.guardianIds.some((guardianId) =>
            work.guardians.some((guardian) => guardian.id === guardianId),
          ),
        'Add a guardian for a player under 18.',
      );
      if (team && (player?.active ?? true)) {
        const roster = work.players.filter(
          (item) => item.active && item.teamId === team.id && item.id !== player?.id,
        );
        assertDom(
          team.active && permittedAge(team, value.dob),
          `The player does not meet ${team.category} age eligibility.`,
        );
        assertDom(roster.length < team.capacity, `${team.name} is at capacity.`);
        assertDom(
          value.jersey === undefined || !roster.some((item) => item.jersey === value.jersey),
          'That jersey number is already in use on this team.',
        );
      }
      const registration = player?.registration ?? `PP-${String(101 + work.players.length).padStart(4, '0')}`;
      work.players = upsert(work.players, {
        ...value,
        id: player?.id ?? id(),
        registration,
        joined: player?.joined ?? dateKey(),
        active: player?.active ?? true,
      });
      log(
        player
          ? player.teamId === value.teamId
            ? 'Player updated'
            : 'Player transferred'
          : 'New player registered',
        value.name,
        'player',
      );
      break;
    }
    case 'player.archive': {
      const player = work.players.find((item) => item.id === command.id);
      assertDom(admin && player, 'Player not available.');
      player.active = false;
      log('Player archived', player.name, 'player');
      break;
    }
    case 'entity.save': {
      assertDom(
        command.record.kind === 'plan' ? finance : admin,
        'You do not have access to update this record.',
      );
      saveEntity(work, command.record, command.id ?? id());
      log(
        `${command.record.kind[0].toUpperCase()}${command.record.kind.slice(1)} ${command.id ? 'updated' : 'created'}`,
        command.record.value.name,
        'settings',
      );
      break;
    }
    case 'event.save': {
      const value = command.value;
      const previous = work.events.find((event) => event.id === command.id);
      assertDom(
        admin ||
          (coach &&
            hasTeam(value.teamId) &&
            (!previous || hasTeam(previous.teamId)) &&
            ['Training', 'Match'].includes(value.type)),
        'You do not manage this team or booking type.',
      );
      assertDom(!previous || previous.status === 'Scheduled', 'Only scheduled events can be edited.');
      assertDom(Date.parse(value.end) > Date.parse(value.start), 'The event must end after it starts.');
      if (value.facilityId && value.type !== 'Maintenance') {
        assertDom(
          work.facilities.some(
            (facility) => facility.id === value.facilityId && facility.status === 'Available',
          ),
          'Select an available facility.',
        );
      }
      const conflict = hasConflict(work.events, value, command.id);
      assertDom(!conflict, `This time conflicts with ${conflict?.title ?? 'another booking'}.`);
      work.events = upsert(work.events, { ...value, id: command.id ?? id(), status: 'Scheduled' });
      log(`Event ${command.id ? 'updated' : 'scheduled'}`, value.title, 'training');
      break;
    }
    case 'event.cancel': {
      const event = work.events.find((item) => item.id === command.id);
      assertDom(
        event && (admin || (coach && hasTeam(event.teamId))) && event.status === 'Scheduled',
        'This event cannot be cancelled.',
      );
      event.status = 'Cancelled';
      log('Event cancelled', event.title, 'training');
      break;
    }
    case 'attendance.save': {
      const event = work.events.find((item) => item.id === command.id);
      assertDom(
        event &&
          event.type === 'Training' &&
          event.status !== 'Cancelled' &&
          (admin || (coach && hasTeam(event.teamId))),
        'Attendance is unavailable for this event.',
      );
      assertDom(Date.parse(event.start) <= Date.now(), 'Attendance opens when the session starts.');
      const ids = new Set(
        event.rosterIds ??
          work.players
            .filter((player) => player.active && player.teamId === event.teamId)
            .map((player) => player.id),
      );
      const included = new Set(command.value.map((record) => record.playerId));
      assertDom(
        included.size === command.value.length &&
          included.size === ids.size &&
          [...included].every((playerId) => ids.has(playerId)),
        'Mark one status for each eligible player.',
      );
      work.attendance = [
        ...work.attendance.filter((record) => record.eventId !== event.id),
        ...command.value.map((record) => ({ ...record, eventId: event.id })),
      ];
      event.rosterIds = [...ids];
      event.status = 'Completed';
      log('Attendance recorded', event.title, 'training');
      break;
    }
    case 'evaluation.add': {
      assertDom(canCoach(command.value.playerId), 'You cannot evaluate this player.');
      assertDom(
        Object.values(command.value.scores).every(
          (score) => Number.isInteger(score) && score >= 1 && score <= 10,
        ),
        'Enter ratings between 1 and 10.',
      );
      work.evaluations.unshift({ ...command.value, id: id(), date: now, coachId: session.coachId ?? '' });
      log(
        'Evaluation added',
        work.players.find((player) => player.id === command.value.playerId)?.name ?? '',
        'player',
      );
      break;
    }
    case 'goal.save': {
      assertDom(canCoach(command.value.playerId), 'You cannot update this development goal.');
      work.goals = upsert(work.goals, { ...command.value, id: command.id ?? id() });
      break;
    }
    case 'match.save': {
      const event = work.events.find((item) => item.id === command.id);
      assertDom(
        event?.type === 'Match' &&
          event.status !== 'Cancelled' &&
          (admin || (coach && hasTeam(event.teamId))),
        'This match cannot be updated.',
      );
      const eligible = new Set(
        event.rosterIds ??
          work.players
            .filter((player) => player.active && player.teamId === event.teamId)
            .map((player) => player.id),
      );
      const lineup = new Set(command.value.lineup.map((entry) => entry.playerId));
      assertDom(
        lineup.size === command.value.lineup.length &&
          [...lineup].every((playerId) => eligible.has(playerId)),
        'Choose each eligible player at most once.',
      );
      if (command.finalize) {
        assertDom(Date.parse(event.start) <= Date.now(), 'A match can be finalized after kickoff.');
        assertDom(
          command.value.us !== undefined &&
            command.value.them !== undefined &&
            command.value.us >= 0 &&
            command.value.them >= 0,
          'Enter both scores.',
        );
        event.status = 'Completed';
        event.rosterIds = [...eligible];
      }
      work.matches = [
        ...work.matches.filter((match) => match.eventId !== event.id),
        { ...command.value, eventId: event.id },
      ];
      log(command.finalize ? 'Match result recorded' : 'Lineup saved', event.title, 'training');
      break;
    }
    case 'membership.add': {
      assertDom(finance, 'Finance access is required.');
      const value = command.value;
      assertDom(!value.ends || value.ends > value.starts, 'End date must be after the start date.');
      assertDom(
        !work.memberships.some(
          (membership) =>
            membership.playerId === value.playerId &&
            (!membership.ends || membership.ends > value.starts) &&
            (!value.ends || value.ends > membership.starts),
        ),
        'This player has a membership during that period.',
      );
      work.memberships.unshift({ ...value, id: id() });
      log(
        'Membership assigned',
        work.players.find((player) => player.id === value.playerId)?.name ?? '',
        'money',
      );
      break;
    }
    case 'invoice.add': {
      assertDom(finance, 'Finance access is required.');
      assertDom(
        command.value.discount >= 0 && command.value.discount <= command.value.subtotal,
        'Discount cannot exceed the invoice subtotal.',
      );
      const number = `INV-${String(301 + work.invoices.length).padStart(4, '0')}`;
      work.invoices.unshift({ ...command.value, number, id: id(), issued: dateKey() });
      log('Invoice issued', number, 'money');
      break;
    }
    case 'payment.add': {
      const invoice = work.invoices.find((item) => item.id === command.id);
      assertDom(finance && invoice && !invoice.voided, 'This invoice is unavailable.');
      const existing = work.payments.find((item) => item.id === command.requestId);
      if (existing) {
        assertDom(
          existing.invoiceId === invoice.id &&
            existing.amount === command.value.amount &&
            existing.method === command.value.method,
          'This payment request has already been used.',
        );
        return work;
      }
      assertDom(
        Number.isInteger(command.value.amount) &&
          command.value.amount > 0 &&
          command.value.amount <= balance(invoice, work.payments),
        'Enter a payment greater than zero and no more than the outstanding balance.',
      );
      work.payments.unshift({ ...command.value, id: command.requestId, invoiceId: invoice.id, date: now });
      log('Membership payment recorded', invoice.number, 'money');
      break;
    }
    case 'payment.reverse': {
      const payment = work.payments.find((item) => item.id === command.id);
      assertDom(
        finance && payment && !payment.reversed && command.reason.trim(),
        'An active payment and a reversal reason are required.',
      );
      payment.reversed = true;
      payment.reversalDate = now;
      payment.reversalReason = command.reason;
      log(
        'Payment reversed',
        work.invoices.find((invoice) => invoice.id === payment.invoiceId)?.number ?? '',
        'money',
      );
      break;
    }
    case 'announcement.add': {
      assertDom(admin, 'Only administrators can publish announcements.');
      work.announcements.unshift({ ...command.value, id: id(), date: now });
      log('Announcement published', command.value.title, 'settings');
      break;
    }
    case 'settings.save': {
      assertDom(admin, 'Only administrators can change academy settings.');
      work.settings = command.value;
      log('Academy settings updated', command.value.name, 'settings');
      break;
    }
    case 'notice.read':
      break;
  }
  return work;
}

function activeSession() {
  const role = getRole();
  assertDom(role, 'Sign in to access the workspace.');
  return demoSessions[role];
}

function getNotices(work: Workspace, session: Session): Notice[] {
  const read: string[] = JSON.parse(localStorage.getItem(`${noticeKey}.${session.role}`) ?? '[]');
  const announcements = work.announcements.map((item) => ({
    id: item.id,
    title: item.title,
    description: item.message,
    date: item.date,
    href: '/announcements',
  }));
  const upcoming = work.events
    .filter((item) => item.status === 'Scheduled' && dateKey(item.start) >= dateKey())
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 2)
    .map((event) => ({
      id: `notice-${event.id}`,
      title: event.title,
      description: `${work.teams.find((team) => team.id === event.teamId)?.name ?? event.type} · Upcoming ${event.type.toLowerCase()}`,
      date: event.start,
      href: '/calendar',
    }));
  const overdue =
    session.role === 'guardian' || session.role === 'finance'
      ? work.invoices
          .filter((invoice) => invoice.due < dateKey() && balance(invoice, work.payments) > 0)
          .slice(0, 3)
          .map((invoice) => ({
            id: `notice-${invoice.id}`,
            title: `${invoice.number} is overdue`,
            description: 'View the outstanding membership balance.',
            date: `${invoice.due}T12:00:00`,
            href: '/finance',
          }))
      : [];
  return [...announcements, ...upcoming, ...overdue].map((notice) => ({
    ...notice,
    read: read.includes(notice.id),
  }));
}

export const demoSource: WorkspaceSource = {
  async getSession() {
    const role = getRole();
    return role ? demoSessions[role] : null;
  },
  async login({ email }) {
    const match = Object.values(demoSessions).find(
      (session) => session.email.toLowerCase() === email.toLowerCase(),
    );
    assertDom(match, `Choose a demo account from ${Object.values(roleLabels).join(', ')}.`);
    return enterDemo(match.role);
  },
  async logout() {
    sessionStorage.setItem(sessionKey, 'signed-out');
  },
  async workspace() {
    return scopeWorkspace(readWorkspace(), activeSession());
  },
  async notifications() {
    const session = activeSession();
    return getNotices(scopeWorkspace(readWorkspace(), session), session);
  },
  async change(command) {
    const session = activeSession();
    if (command.type === 'notice.read') {
      const key = `${noticeKey}.${session.role}`;
      const stored = new Set<string>(JSON.parse(localStorage.getItem(key) ?? '[]'));
      stored.add(command.id);
      localStorage.setItem(key, JSON.stringify([...stored]));
      return;
    }
    localStorage.setItem(workspaceKey, JSON.stringify(applyCommand(readWorkspace(), session, command)));
  },
};
