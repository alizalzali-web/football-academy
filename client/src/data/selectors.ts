import type { Attendance, Event, Invoice, Payment, Team, Workspace } from './types';

export function ageOn(dob: string, asOf: string) {
  const [birthYear, birthMonth, birthDay] = dob.split('-').map(Number);
  const [year, month, day] = asOf.split('-').map(Number);
  const beforeBirthday = month < birthMonth || (month === birthMonth && day < birthDay);
  return year - birthYear - Number(beforeBirthday);
}

export function dateKey(date: Date | string = new Date()) {
  const local = new Date(date);
  return `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
}

export function addDays(date: Date, count: number) {
  const next = new Date(date);
  next.setDate(date.getDate() + count);
  return next;
}

export function timestamp(offset: number, hour = 12, minute = 0) {
  const date = addDays(new Date(), offset);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

export function formatDay(
  value: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
) {
  return new Intl.DateTimeFormat('en-GB', options).format(
    new Date(value.length === 10 ? `${value}T12:00:00` : value),
  );
}

export const formatTime = (value: string) =>
  formatDay(value, { hour: 'numeric', minute: '2-digit', hour12: true });
export const initials = (value: string) =>
  value
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
export const money = (cents: number, currency: string, decimals = 2) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(cents / 100);

export function permittedAge(team: Team, dob: string, now = dateKey()) {
  const [year, month] = now.split('-').map(Number);
  const seasonStart = `${month >= 7 ? year : year - 1}-07-01`;
  const age = ageOn(dob, seasonStart);
  if (team.category === 'Senior') return age >= 18;
  const maximum = Number(team.category.replace('U', ''));
  return age < maximum && (maximum === 8 || age >= maximum - 2);
}

export function hasConflict(events: Event[], next: Omit<Event, 'id' | 'status'>, ignore?: string) {
  return events.find(
    (event) =>
      event.id !== ignore &&
      event.status !== 'Cancelled' &&
      Date.parse(event.start) < Date.parse(next.end) &&
      Date.parse(next.start) < Date.parse(event.end) &&
      Boolean(
        (next.teamId && event.teamId === next.teamId) ||
        (next.coachId && event.coachId === next.coachId) ||
        (next.facilityId && event.facilityId === next.facilityId),
      ),
  );
}

export function attendancePercentage(records: Attendance[]) {
  const eligible = records.filter(
    ({ status }) => status === 'Present' || status === 'Late' || status === 'Absent',
  );
  return eligible.length
    ? Math.round((100 * eligible.filter(({ status }) => status !== 'Absent').length) / eligible.length)
    : null;
}

export function balance(invoice: Invoice, payments: Payment[]) {
  return invoice.voided
    ? 0
    : invoice.subtotal -
        invoice.discount -
        payments
          .filter((payment) => payment.invoiceId === invoice.id && !payment.reversed)
          .reduce((total, payment) => total + payment.amount, 0);
}

export function invoiceStatus(invoice: Invoice, payments: Payment[], today = dateKey()) {
  const due = balance(invoice, payments);
  if (invoice.voided) return 'Voided';
  if (due === 0) return 'Paid';
  if (invoice.due < today) return 'Overdue';
  return due < invoice.subtotal - invoice.discount ? 'Partial' : 'Open';
}

export function cashIn(payments: Payment[], start: string, end: string) {
  return payments.reduce((total, payment) => {
    const posted = dateKey(payment.date);
    const reversed = payment.reversalDate ? dateKey(payment.reversalDate) : '';
    return (
      total +
      (posted >= start && posted < end ? payment.amount : 0) -
      (reversed >= start && reversed < end ? payment.amount : 0)
    );
  }, 0);
}

export function matchTotals(workspace: Workspace, teamId: string) {
  const events = new Set(
    workspace.events
      .filter((event) => event.teamId === teamId && event.status === 'Completed')
      .map((event) => event.id),
  );
  const results = workspace.matches.filter(
    (match) => events.has(match.eventId) && match.us !== undefined && match.them !== undefined,
  );
  return results.reduce(
    (total, match) => {
      const us = match.us ?? 0;
      const them = match.them ?? 0;
      return {
        wins: total.wins + Number(us > them),
        draws: total.draws + Number(us === them),
        losses: total.losses + Number(us < them),
        goalsFor: total.goalsFor + us,
        goalsAgainst: total.goalsAgainst + them,
      };
    },
    { wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 },
  );
}
