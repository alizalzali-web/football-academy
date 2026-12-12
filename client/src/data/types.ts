export type Role = 'administrator' | 'coach' | 'player' | 'guardian' | 'finance';
export type Session = {
  id: string;
  name: string;
  email: string;
  role: Role;
  playerIds?: string[];
  coachId?: string;
};

export const roleLabels: Record<Role, string> = {
  administrator: 'Administrator',
  coach: 'Coach',
  player: 'Player',
  guardian: 'Parent / Guardian',
  finance: 'Finance Officer',
};

export type Guardian = { id: string; name: string; email: string; phone: string };
export type Coach = {
  id: string;
  name: string;
  email: string;
  qualifications: string;
  experience: number;
  specialty: string;
  active: boolean;
};
export type Team = {
  id: string;
  name: string;
  category: string;
  capacity: number;
  coachId: string;
  assistantIds: string[];
  color: string;
  active: boolean;
};
export type Player = {
  id: string;
  registration: string;
  name: string;
  dob: string;
  nationality: string;
  position: string;
  teamId: string;
  jersey?: number;
  guardianIds: string[];
  joined: string;
  active: boolean;
  foot: string;
  email: string;
  emergency: string;
  height?: number;
  weight?: number;
  photo?: string;
};
export type Facility = {
  id: string;
  name: string;
  type: string;
  capacity: number;
  status: 'Available' | 'Maintenance' | 'Retired';
};
export type EventType = 'Training' | 'Match' | 'Booking' | 'Maintenance';
export type Event = {
  id: string;
  title: string;
  type: EventType;
  teamId: string;
  coachId: string;
  facilityId: string;
  start: string;
  end: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  notes: string;
  rosterIds?: string[];
  opponent?: string;
  venue?: string;
  home?: boolean;
  competition?: string;
};
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused' | 'Injured';
export const attendanceStatuses: AttendanceStatus[] = ['Present', 'Absent', 'Late', 'Excused', 'Injured'];
export type Attendance = { eventId: string; playerId: string; status: AttendanceStatus };
export const ratingNames = [
  'Passing',
  'Shooting',
  'Dribbling',
  'Ball control',
  'Speed',
  'Stamina',
  'Defensive ability',
  'Tactical awareness',
  'Teamwork',
  'Discipline',
] as const;
export type Ratings = Record<(typeof ratingNames)[number], number>;
export type Evaluation = {
  id: string;
  playerId: string;
  coachId: string;
  date: string;
  scores: Ratings;
  feedback: string;
  strengths: string;
  improvements: string;
};
export type Goal = { id: string; playerId: string; target: string; due: string; completed: boolean };
export type LineupPlayer = {
  playerId: string;
  role: 'Starter' | 'Substitute';
  minutes: number;
  goals: number;
  assists: number;
  yellow: number;
  red: number;
};
export type MatchDetails = {
  eventId: string;
  formation: string;
  us?: number;
  them?: number;
  lineup: LineupPlayer[];
  notes: string;
};
export type Plan = {
  id: string;
  name: string;
  fee: number;
  period: 'Monthly' | 'Quarterly' | 'Annual';
  active: boolean;
};
export type Membership = { id: string; playerId: string; planId: string; starts: string; ends?: string };
export type Invoice = {
  id: string;
  number: string;
  playerId: string;
  planId: string;
  due: string;
  issued: string;
  subtotal: number;
  discount: number;
  voided?: boolean;
};
export type Payment = {
  id: string;
  invoiceId: string;
  amount: number;
  method: 'Cash' | 'Bank transfer';
  date: string;
  reversed?: boolean;
  reversalDate?: string;
  reversalReason?: string;
};
export type Announcement = {
  id: string;
  title: string;
  message: string;
  audience: 'Academy' | 'Team' | 'Role';
  target: string;
  date: string;
};
export type Notice = {
  id: string;
  title: string;
  description: string;
  date: string;
  href: string;
  read: boolean;
};
export type Activity = {
  id: string;
  title: string;
  detail: string;
  date: string;
  actor: string;
  kind: 'player' | 'training' | 'money' | 'settings';
};
export type Settings = { name: string; currency: string; timezone: string };

export type Workspace = {
  players: Player[];
  guardians: Guardian[];
  coaches: Coach[];
  teams: Team[];
  facilities: Facility[];
  events: Event[];
  attendance: Attendance[];
  evaluations: Evaluation[];
  goals: Goal[];
  matches: MatchDetails[];
  plans: Plan[];
  memberships: Membership[];
  invoices: Invoice[];
  payments: Payment[];
  announcements: Announcement[];
  activity: Activity[];
  settings: Settings;
};

export type PlayerDraft = Omit<Player, 'id' | 'registration' | 'joined' | 'active'>;
export type TeamDraft = Omit<Team, 'id'>;
export type EventDraft = Omit<Event, 'id' | 'status' | 'rosterIds'>;
export type EntityDraft =
  | { kind: 'team'; value: TeamDraft }
  | { kind: 'coach'; value: Omit<Coach, 'id'> }
  | { kind: 'guardian'; value: Omit<Guardian, 'id'> }
  | { kind: 'facility'; value: Omit<Facility, 'id'> }
  | { kind: 'plan'; value: Omit<Plan, 'id'> };

export type Command =
  | { type: 'player.save'; id?: string; value: PlayerDraft }
  | { type: 'player.archive'; id: string }
  | { type: 'entity.save'; id?: string; record: EntityDraft }
  | { type: 'event.save'; id?: string; value: EventDraft }
  | { type: 'event.cancel'; id: string }
  | { type: 'attendance.save'; id: string; value: Attendance[] }
  | { type: 'evaluation.add'; value: Omit<Evaluation, 'id' | 'date' | 'coachId'> }
  | { type: 'goal.save'; id?: string; value: Omit<Goal, 'id'> }
  | { type: 'match.save'; id: string; value: Omit<MatchDetails, 'eventId'>; finalize: boolean }
  | { type: 'membership.add'; value: Omit<Membership, 'id'> }
  | { type: 'invoice.add'; value: Omit<Invoice, 'id' | 'number' | 'issued'> }
  | { type: 'payment.add'; id: string; value: Pick<Payment, 'amount' | 'method'>; requestId: string }
  | { type: 'payment.reverse'; id: string; reason: string }
  | { type: 'announcement.add'; value: Omit<Announcement, 'id' | 'date'> }
  | { type: 'notice.read'; id: string }
  | { type: 'settings.save'; value: Settings };

export interface WorkspaceSource {
  getSession(): Promise<Session | null>;
  login(credentials: { email: string; password: string }): Promise<Session>;
  logout(): Promise<void>;
  workspace(): Promise<Workspace>;
  notifications(): Promise<Notice[]>;
  change(command: Command): Promise<void>;
}
