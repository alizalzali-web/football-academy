import { describe, expect, it } from 'vitest';
import { applyCommand, scopeWorkspace } from './demo';
import { demoSessions, seedWorkspace } from './seed';
import { ageOn, attendancePercentage, balance, hasConflict, permittedAge } from './selectors';

describe('workspace rules', () => {
  it('calculates ages on birthday boundaries and uses the team season cutoff', () => {
    const team = seedWorkspace().teams.find((item) => item.category === 'U12')!;
    expect(ageOn('2014-07-01', '2026-06-30')).toBe(11);
    expect(ageOn('2014-07-01', '2026-07-01')).toBe(12);
    expect(permittedAge(team, '2014-07-02', '2026-12-12')).toBe(true);
    expect(permittedAge(team, '2014-07-01', '2026-12-12')).toBe(false);
  });

  it('allows adjoining reservations and rejects coach, facility, or team overlap', () => {
    const data = seedWorkspace();
    const first = data.events[0];
    const adjacent = {
      ...first,
      start: first.end,
      end: new Date(Date.parse(first.end) + 3600000).toISOString(),
    };
    expect(hasConflict([first], adjacent)).toBeUndefined();
    expect(hasConflict([first], { ...first, facilityId: 'other', teamId: 'other' })?.id).toBe(first.id);
    expect(hasConflict([{ ...first, status: 'Cancelled' }], first)).toBeUndefined();
  });

  it('excludes excused and injured individual records from the attendance rate', () => {
    const common = { eventId: 'e', playerId: 'p' };
    expect(
      attendancePercentage([
        { ...common, status: 'Late' },
        { ...common, status: 'Absent' },
        { ...common, status: 'Excused' },
      ]),
    ).toBe(50);
    expect(attendancePercentage([{ ...common, status: 'Injured' }])).toBeNull();
  });

  it('scopes guardian profiles, invoices, and attendance to the linked children', () => {
    const scope = scopeWorkspace(seedWorkspace(), demoSessions.guardian);
    expect(scope.players.map((player) => player.id)).toEqual(['p-2', 'p-32']);
    expect(scope.invoices.map((item) => item.playerId)).toEqual(['p-2', 'p-32']);
    expect(scope.attendance.every((record) => ['p-2', 'p-32'].includes(record.playerId))).toBe(true);
    expect(scope.guardians).toEqual([]);
  });

  it('preserves the original payment, rejects excess and retries, and restores the balance on reversal', () => {
    const data = seedWorkspace();
    const invoice = data.invoices[0];
    const requestId = 't-payment';
    const amount = 3200;
    const charge = {
      type: 'payment.add' as const,
      id: invoice.id,
      value: { amount, method: 'Cash' as const },
      requestId,
    };
    const initial = balance(invoice, data.payments);
    const charged = applyCommand(data, demoSessions.finance, charge);
    expect(balance(invoice, charged.payments)).toBe(initial - amount);
    expect(applyCommand(charged, demoSessions.finance, charge).payments).toEqual(charged.payments);
    expect(() =>
      applyCommand(charged, demoSessions.finance, {
        ...charge,
        requestId: 'too-high',
        value: { ...charge.value, amount: initial },
      }),
    ).toThrow(/outstanding balance/);
    const correction = applyCommand(charged, demoSessions.finance, {
      type: 'payment.reverse',
      id: requestId,
      reason: 'Incorrect entry',
    });
    expect(balance(invoice, correction.payments)).toBe(initial);
    expect(correction.payments.find((payment) => payment.id === requestId)?.amount).toBe(amount);
  });
});
