import { useState } from 'react';
import { Download, Megaphone, Plus, Printer } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useSearchParams } from 'react-router-dom';
import { useWorkspace } from '@/app/workspace';
import {
  Badge,
  Card,
  DataTable,
  Empty,
  FormActions,
  FormField,
  PageTitle,
  SearchField,
} from '@/components/common';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import {
  attendancePercentage,
  balance,
  cashIn,
  dateKey,
  formatDay,
  invoiceStatus,
  money,
} from '@/data/selectors';
import { roleLabels, type Announcement, type Role } from '@/data/types';
import { saveCsv } from '@/lib/utils';

export function Announcements() {
  const { work, run, pending, user } = useWorkspace();
  const [create, setCreate] = useState(false);
  const [audience, setAudience] = useState<Announcement['audience']>('Academy');
  const [filter, setFilter] = useState('');
  const rows = work.announcements.filter((item) => !filter || item.audience === filter);
  return (
    <>
      <PageTitle
        title="Announcements"
        subtitle="Keep teams, families, and staff informed."
        actions={
          user.role === 'administrator' && (
            <Button
              onClick={() => {
                setAudience('Academy');
                setCreate(true);
              }}
            >
              <Plus size={18} /> New announcement
            </Button>
          )
        }
      />
      <div className="toolbar standalone">
        <select aria-label="Announcement audience" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All audiences</option>
          <option>Academy</option>
          <option>Team</option>
          <option>Role</option>
        </select>
      </div>
      <div className="announcements-list">
        {rows.map((item) => (
          <Card key={item.id} className="announcement">
            <span className="icon-tile tone-mint">
              <Megaphone size={20} />
            </span>
            <div>
              <h2>{item.title}</h2>
              <p>{item.message}</p>
              <small>
                {formatDay(item.date)} ·{' '}
                {item.audience === 'Team'
                  ? (work.teams.find((team) => team.id === item.target)?.name ?? 'Team')
                  : item.audience === 'Role'
                    ? (roleLabels[item.target as Role] ?? 'Role')
                    : 'Academy-wide'}
              </small>
            </div>
          </Card>
        ))}
      </div>
      {!rows.length && (
        <Card>
          <Empty title="No announcements for this audience" />
        </Card>
      )}
      {create && (
        <Modal title="New announcement" onClose={() => setCreate(false)}>
          <form
            className="form-grid"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              if (
                await run(
                  {
                    type: 'announcement.add',
                    value: {
                      title: String(form.get('title')).trim(),
                      message: String(form.get('message')).trim(),
                      audience,
                      target: String(form.get('target') ?? ''),
                    },
                  },
                  'Announcement published',
                )
              )
                setCreate(false);
            }}
          >
            <FormField label="Title" full>
              <input name="title" required maxLength={100} />
            </FormField>
            <FormField label="Audience">
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as Announcement['audience'])}
              >
                <option>Academy</option>
                <option>Team</option>
                <option>Role</option>
              </select>
            </FormField>
            {audience === 'Team' && (
              <FormField label="Team">
                <select name="target" required>
                  {work.teams.map((team) => (
                    <option value={team.id} key={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </FormField>
            )}
            {audience === 'Role' && (
              <FormField label="Role">
                <select name="target" required>
                  {Object.entries(roleLabels).map(([role, label]) => (
                    <option key={role} value={role}>
                      {label}
                    </option>
                  ))}
                </select>
              </FormField>
            )}
            <FormField label="Message" full>
              <textarea name="message" rows={5} required maxLength={1200} />
            </FormField>
            <FormActions cancel={() => setCreate(false)} pending={pending} save="Publish" />
          </form>
        </Modal>
      )}
    </>
  );
}

const reportNames = [
  'Registrations',
  'Player demographics',
  'Team enrollment',
  'Attendance',
  'Development',
  'Match performance',
  'Monthly revenue',
  'Outstanding payments',
  'Membership status',
  'Facility utilization',
] as const;
type ReportName = (typeof reportNames)[number];
const financial: ReportName[] = ['Monthly revenue', 'Outstanding payments', 'Membership status'];

export function Reports() {
  const { work, user } = useWorkspace();
  const reports = reportNames.filter((name) =>
    user.role === 'finance'
      ? financial.includes(name)
      : user.role === 'coach'
        ? !financial.includes(name) && name !== 'Facility utilization'
        : true,
  );
  const [selection, setSelection] = useState<ReportName>(reports[0]);
  const [teamId, setTeamId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const range = (date: string) => (!from || date >= from) && (!to || date <= to);
  const teams = work.teams.filter((team) => !teamId || team.id === teamId);
  const players = work.players.filter((player) => !teamId || player.teamId === teamId);
  const playerIds = new Set(players.map((player) => player.id));
  const events = work.events.filter(
    (event) => (!teamId || event.teamId === teamId) && range(dateKey(event.start)),
  );
  const invoices = work.invoices.filter((item) => playerIds.has(item.playerId));
  let rows: { label: string; value: number; detail?: string }[] = [];
  let unit = 'Count';
  let currency = false;
  switch (selection) {
    case 'Registrations': {
      const dates = players.filter((item) => range(item.joined)).map((item) => item.joined.slice(0, 7));
      rows = [...new Set(dates)]
        .sort()
        .map((month) => ({ label: month, value: dates.filter((item) => item === month).length }));
      break;
    }
    case 'Player demographics':
      rows = [...new Set(players.map((player) => player.nationality))].map((label) => ({
        label,
        value: players.filter((player) => player.nationality === label && range(player.joined)).length,
      }));
      break;
    case 'Team enrollment':
      rows = teams.map((team) => ({
        label: team.name,
        value: players.filter((player) => player.active && player.teamId === team.id && range(player.joined))
          .length,
        detail: `Capacity ${team.capacity}`,
      }));
      break;
    case 'Attendance': {
      const eventsByTeam = new Map(
        events.filter((event) => event.status === 'Completed').map((event) => [event.id, event.teamId]),
      );
      rows = teams.flatMap((team) => {
        const rate = attendancePercentage(
          work.attendance.filter((entry) => eventsByTeam.get(entry.eventId) === team.id),
        );
        return rate === null ? [] : [{ label: team.name, value: rate }];
      });
      unit = '% present or late';
      break;
    }
    case 'Development': {
      const assessments = work.evaluations.filter(
        (item) => playerIds.has(item.playerId) && range(dateKey(item.date)),
      );
      rows = teams.map((team) => ({
        label: team.name,
        value: assessments.filter(
          (item) => players.find((player) => player.id === item.playerId)?.teamId === team.id,
        ).length,
      }));
      break;
    }
    case 'Match performance':
      rows = teams.map((team) => {
        const matches = work.matches.filter((record) =>
          events.some(
            (event) =>
              event.id === record.eventId && event.teamId === team.id && event.status === 'Completed',
          ),
        );
        return {
          label: team.name,
          value: matches.filter((match) => (match.us ?? 0) > (match.them ?? 0)).length,
          detail: `${matches.length} completed fixtures`,
        };
      });
      unit = 'Wins';
      break;
    case 'Monthly revenue': {
      const invoiceIds = new Set(invoices.map((invoice) => invoice.id));
      const payments = work.payments.filter((payment) => invoiceIds.has(payment.invoiceId));
      const months = [
        ...new Set(
          payments
            .flatMap((payment) => [
              dateKey(payment.date),
              ...(payment.reversalDate ? [dateKey(payment.reversalDate)] : []),
            ])
            .filter(range)
            .map((date) => date.slice(0, 7)),
        ),
      ].sort();
      rows = months.map((label) => {
        const [year, month] = label.split('-').map(Number);
        const start = `${label}-01`;
        const end = dateKey(new Date(year, month, 1));
        const lower = from && from > start ? from : start;
        const upper =
          to && to < end ? `${to.slice(0, 8)}${String(Number(to.slice(-2)) + 1).padStart(2, '0')}` : end;
        return { label, value: cashIn(payments, lower, upper) / 100 };
      });
      currency = true;
      unit = work.settings.currency;
      break;
    }
    case 'Outstanding payments':
      rows = invoices
        .filter((invoice) => balance(invoice, work.payments) > 0 && range(invoice.due))
        .map((invoice) => ({
          label: invoice.number,
          value: balance(invoice, work.payments) / 100,
          detail: invoiceStatus(invoice, work.payments),
        }));
      currency = true;
      unit = work.settings.currency;
      break;
    case 'Membership status':
      rows = ['Scheduled', 'Active', 'Ended'].map((label) => ({
        label,
        value: work.memberships.filter(
          (item) =>
            playerIds.has(item.playerId) &&
            range(item.starts) &&
            (item.starts > dateKey()
              ? 'Scheduled'
              : item.ends && item.ends <= dateKey()
                ? 'Ended'
                : 'Active') === label,
        ).length,
      }));
      break;
    case 'Facility utilization':
      rows = work.facilities.map((facility) => ({
        label: facility.name,
        value: Math.round(
          events
            .filter(
              (event) =>
                event.facilityId === facility.id &&
                event.status !== 'Cancelled' &&
                event.type !== 'Maintenance',
            )
            .reduce(
              (minutes, event) => minutes + (Date.parse(event.end) - Date.parse(event.start)) / 60000,
              0,
            ),
        ),
      }));
      unit = 'Booked minutes';
      break;
  }
  const columns = [
    { label: 'Category', cell: (row: (typeof rows)[number]) => row.label },
    {
      label: unit,
      cell: (row: (typeof rows)[number]) =>
        currency ? money(row.value * 100, work.settings.currency) : row.value,
    },
    { label: 'Details', cell: (row: (typeof rows)[number]) => row.detail ?? '—' },
  ];
  return (
    <>
      <PageTitle
        title="Reports"
        subtitle="Explore academy trends and export filtered records."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                saveCsv(`pitchpro-${selection.toLowerCase().replaceAll(' ', '-')}.csv`, [
                  ['Category', unit, 'Details'],
                  ...rows.map((row) => [row.label, row.value, row.detail ?? '']),
                ])
              }
            >
              <Download size={17} /> Export CSV
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer size={17} /> Print
            </Button>
          </>
        }
      />
      <div className="toolbar standalone">
        <label>
          Report{' '}
          <select
            value={selection}
            onChange={(e) => {
              setSelection(e.target.value as ReportName);
              setPage(1);
            }}
          >
            {reports.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          Team{' '}
          <select
            value={teamId}
            onChange={(e) => {
              setTeamId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All teams</option>
            {work.teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <div className="print-document">
        <Card title={selection} subtitle={unit}>
          {rows.length ? (
            <>
              <div className="report-chart" role="img" aria-label={`${selection} bar chart`}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rows.slice(0, 12)} margin={{ top: 12, right: 30, left: 0, bottom: 16 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                    <XAxis dataKey="label" tickLine={false} fontSize={10} stroke="var(--muted-foreground)" />
                    <YAxis tickLine={false} fontSize={11} stroke="var(--muted-foreground)" />
                    <Tooltip />
                    <Bar
                      dataKey="value"
                      name={unit}
                      fill="var(--chart-line)"
                      radius={[5, 5, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="screen-only">
                <DataTable
                  rows={rows}
                  keyOf={(row) => row.label}
                  page={page}
                  changePage={setPage}
                  columns={columns}
                />
              </div>
              <div className="print-only">
                <DataTable rows={rows} keyOf={(row) => row.label} columns={columns} />
              </div>
            </>
          ) : (
            <Empty title="No data for this report" description="Change your filters to find more records." />
          )}
        </Card>
      </div>
    </>
  );
}

export function Settings() {
  const { work, run, pending } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const audit = params.get('tab') === 'audit';
  const rows = work.activity.filter((item) =>
    `${item.title} ${item.actor} ${item.detail}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <PageTitle title="Settings" subtitle="Manage academy preferences and review administrative activity." />
      <div className="segmented">
        <button type="button" aria-pressed={!audit} onClick={() => setParams({})}>
          Academy
        </button>
        <button type="button" aria-pressed={audit} onClick={() => setParams({ tab: 'audit' })}>
          Audit log
        </button>
      </div>
      {audit ? (
        <Card title="Audit log" actions={<Badge value="Read only" />}>
          <div className="table-toolbar">
            <SearchField
              placeholder="Search audit records"
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
            />
          </div>
          <DataTable
            rows={rows}
            keyOf={(item) => item.id}
            page={page}
            changePage={setPage}
            columns={[
              { label: 'Action', cell: (record) => <strong>{record.title}</strong> },
              { label: 'Details', cell: (record) => record.detail },
              { label: 'Actor', cell: (record) => record.actor },
              {
                label: 'Time',
                cell: (record) =>
                  formatDay(record.date, {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  }),
              },
            ]}
          />
        </Card>
      ) : (
        <Card title="Academy profile" subtitle="Preferences shared across your workspace.">
          <form
            className="form-grid padded"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              await run(
                {
                  type: 'settings.save',
                  value: {
                    name: String(form.get('name')).trim(),
                    currency: work.settings.currency,
                    timezone: work.settings.timezone,
                  },
                },
                'Academy settings saved',
              );
            }}
          >
            <FormField label="Academy name" full>
              <input name="name" required maxLength={110} defaultValue={work.settings.name} />
            </FormField>
            <FormField label="Currency">
              <input value={work.settings.currency} readOnly />
            </FormField>
            <FormField label="Time zone">
              <input value={work.settings.timezone} readOnly />
            </FormField>
            <div className="form-actions">
              <Button type="submit" disabled={pending}>
                Save changes
              </Button>
            </div>
          </form>
        </Card>
      )}
    </>
  );
}
