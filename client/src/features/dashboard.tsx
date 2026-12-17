import { useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BadgeDollarSign,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardCheck,
  Clock3,
  Goal,
  MapPin,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useWorkspace } from '@/app/workspace';
import { Avatar, Badge, Card, CardLink, Empty, PageTitle } from '@/components/common';
import { Button } from '@/components/ui/button';
import {
  addDays,
  attendancePercentage,
  balance,
  cashIn,
  dateKey,
  formatDay,
  formatTime,
  money,
} from '@/data/selectors';
import type { Event, Workspace } from '@/data/types';

function Stat({
  icon: Icon,
  tone,
  label,
  value,
  detail,
  change,
  to,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: string | number;
  detail: string;
  change?: number;
  to: string;
}) {
  return (
    <Link to={to} className="stat-card card">
      <div className="stat-top">
        <span className={`icon-tile tone-${tone}`}>
          <Icon size={19} strokeWidth={1.85} />
        </span>
        <ArrowUpRight className="stat-link-arrow" size={16} aria-hidden="true" />
      </div>
      <p>{label}</p>
      <strong>{value}</strong>
      <div className="stat-detail">
        {change !== undefined && change !== 0 && (
          <span className={`stat-change ${change < 0 ? 'stat-down' : ''}`}>
            {change > 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
            {change > 0 ? '+' : '−'}
            {Math.abs(change)}%
          </span>
        )}
        <span>{detail}</span>
      </div>
    </Link>
  );
}

const scheduleFilters = [
  { label: 'All events', type: null },
  { label: 'Training', type: 'Training' },
  { label: 'Matches', type: 'Match' },
] as const;

function Upcoming({ events, work }: { events: Event[]; work: Workspace }) {
  const [filter, setFilter] = useState<(typeof scheduleFilters)[number]['type']>(null);
  const visible = filter ? events.filter((event) => event.type === filter) : events;
  return (
    <Card
      title="Upcoming events"
      className="upcoming-card"
      actions={<CardLink to="/calendar">View calendar</CardLink>}
    >
      <div className="event-filters" role="group" aria-label="Filter upcoming events">
        {scheduleFilters.map(({ label, type }) => (
          <button type="button" key={label} aria-pressed={filter === type} onClick={() => setFilter(type)}>
            {label}
          </button>
        ))}
      </div>
      {visible.length ? (
        <ol className="upcoming-list" aria-label="Upcoming schedule">
          {visible.slice(0, 3).map((event) => {
            const team = work.teams.find((team) => team.id === event.teamId)?.name;
            const venue =
              work.facilities.find((facility) => facility.id === event.facilityId)?.name ?? event.venue;
            return (
              <li key={event.id}>
                <Link to={`/calendar?event=${event.id}`}>
                  <time
                    className={`event-date ${event.type === 'Match' ? 'event-date-match' : ''}`}
                    dateTime={event.start}
                  >
                    <strong>{formatDay(event.start, { day: 'numeric' })}</strong>
                    <small>{formatDay(event.start, { month: 'short' })}</small>
                  </time>
                  <span className="event-summary">
                    <span className={`event-kind ${event.type === 'Match' ? 'kind-match' : ''}`}>
                      {event.type}
                    </span>
                    <strong>{event.title}</strong>
                    <small>
                      {team && (
                        <>
                          {team} <span>·</span>{' '}
                        </>
                      )}
                      {formatTime(event.start)}
                    </small>
                    {venue && (
                      <small className="event-venue">
                        <MapPin size={12} aria-hidden="true" />
                        {venue}
                      </small>
                    )}
                  </span>
                  <ArrowUpRight className="event-arrow" size={15} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ol>
      ) : (
        <Empty
          title={
            filter === 'Match'
              ? 'No upcoming matches'
              : filter === 'Training'
                ? 'No upcoming training'
                : 'No upcoming events'
          }
        />
      )}
    </Card>
  );
}

function enrollment(work: Workspace, months: number, today: Date) {
  return Array.from({ length: months }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - months + index + 1, 1);
    const end = new Date(date.getFullYear(), date.getMonth() + 1, 1);
    const boundary = dateKey(end);
    return {
      name: formatDay(date.toISOString(), { month: 'short' }),
      count: work.players.filter((player) => player.joined < boundary).length,
    };
  });
}

export function Dashboard() {
  const { user, work } = useWorkspace();
  const [range, setRange] = useState(6);
  const [showTable, setShowTable] = useState(false);
  const today = new Date();
  const date = dateKey(today);
  const firstOfMonth = dateKey(new Date(today.getFullYear(), today.getMonth(), 1));
  const firstOfNext = dateKey(new Date(today.getFullYear(), today.getMonth() + 1, 1));
  const firstOfPrevious = dateKey(new Date(today.getFullYear(), today.getMonth() - 1, 1));
  const upcoming = work.events
    .filter((event) => event.status === 'Scheduled' && new Date(event.start) >= today)
    .sort((a, b) => a.start.localeCompare(b.start));
  const withinWeek = upcoming.filter((event) => dateKey(event.start) < dateKey(addDays(today, 7)));
  const sessions = withinWeek.filter((event) => event.type === 'Training').length;
  const games = withinWeek.filter((event) => event.type === 'Match').length;
  const active = work.players.filter((player) => player.active);
  const priorPlayers = active.filter((player) => player.joined < firstOfMonth).length;
  const newPlayers = active.length - priorPlayers;
  const growth = priorPlayers ? Math.round((newPlayers / priorPlayers) * 100) : undefined;
  const totalCollected = cashIn(work.payments, firstOfMonth, firstOfNext);
  const priorCollected = cashIn(work.payments, firstOfPrevious, firstOfMonth);
  const revenueChange = priorCollected
    ? Math.round(((totalCollected - priorCollected) / priorCollected) * 100)
    : undefined;
  const attendance = attendancePercentage(
    work.attendance.filter((record) =>
      work.events.some((event) => event.id === record.eventId && event.status === 'Completed'),
    ),
  );
  const open = work.invoices.reduce((total, invoice) => total + balance(invoice, work.payments), 0);
  const overdue = work.invoices.filter(
    (invoice) => invoice.due < date && balance(invoice, work.payments) > 0,
  ).length;
  const chart = enrollment(work, range, today);
  const season = today.getMonth() >= 6 ? today.getFullYear() : today.getFullYear() - 1;
  const admin = user.role === 'administrator';
  const finance = user.role === 'finance';
  const coach = user.role === 'coach';
  const family = user.role === 'guardian' || user.role === 'player';
  const statsDate = formatDay(today.toISOString(), {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const currency = work.settings.currency;
  const rate = attendance === null ? '—' : `${attendance}%`;
  const titleTime =
    sessions || games
      ? `${sessions} training ${sessions === 1 ? 'session' : 'sessions'} and ${games} ${games === 1 ? 'match' : 'matches'} in the next 7 days.`
      : 'There are no fixtures or sessions in the next 7 days.';

  return (
    <>
      <PageTitle
        title="Dashboard"
        subtitle={
          admin
            ? 'Manage squads, sessions, and academy operations.'
            : finance
              ? 'Keep track of memberships, payments, and outstanding fees.'
              : coach
                ? 'Manage your squads and prepare for the week ahead.'
                : 'Your football schedule, attendance, and development.'
        }
        actions={
          <span className="date-chip">
            <CalendarDays size={17} />
            {statsDate}
          </span>
        }
      />
      <section className="dashboard-hero" aria-labelledby="academy-greeting">
        <div className="hero-inner">
          <p className="season-tag">
            <span aria-hidden="true" />
            {work.settings.name}
          </p>
          <h2 id="academy-greeting">Welcome back, {user.name.split(' ')[0]}.</h2>
          <p>
            {finance
              ? `${overdue} ${overdue === 1 ? 'invoice needs' : 'invoices need'} your attention.`
              : titleTime}
          </p>
          <Button className="hero-button" asChild>
            <Link to={finance ? '/finance' : '/calendar'}>
              {finance ? 'View invoices' : 'View schedule'} <ArrowRight size={16} />
            </Link>
          </Button>
        </div>
        <span className="hero-season">
          Season {season}/{String(season + 1).slice(2)}
        </span>
      </section>
      {admin && (
        <div className="stats-grid">
          <Stat
            icon={UsersRound}
            tone="mint"
            label="Active players"
            value={active.length}
            detail={newPlayers ? `${newPlayers} new this month` : 'Registered players'}
            change={growth}
            to="/players"
          />
          <Stat
            icon={ShieldCheck}
            tone="blue"
            label="Active teams"
            value={work.teams.filter((team) => team.active).length}
            detail={`${work.coaches.filter((staff) => staff.active).length} active coaches`}
            to="/teams"
          />
          <Stat
            icon={ClipboardCheck}
            tone="violet"
            label="Attendance rate"
            value={rate}
            detail="Across completed sessions"
            to="/attendance"
          />
          <Stat
            icon={BadgeDollarSign}
            tone="amber"
            label="Monthly revenue"
            value={money(totalCollected, currency, 0)}
            detail={revenueChange ? 'vs. previous month' : 'Net receipts this month'}
            change={revenueChange}
            to="/finance"
          />
        </div>
      )}
      {coach && (
        <div className="stats-grid">
          <Stat
            icon={UsersRound}
            tone="mint"
            label="Squad players"
            value={active.length}
            detail="Assigned teams"
            to="/players"
          />
          <Stat
            icon={ShieldCheck}
            tone="blue"
            label="Your teams"
            value={work.teams.length}
            detail="Active assignments"
            to="/teams"
          />
          <Stat
            icon={ClipboardCheck}
            tone="violet"
            label="Attendance rate"
            value={rate}
            detail="Completed sessions"
            to="/attendance"
          />
          <Stat
            icon={Goal}
            tone="amber"
            label="Upcoming matches"
            value={upcoming.filter((event) => event.type === 'Match').length}
            detail="Scheduled fixtures"
            to="/matches"
          />
        </div>
      )}
      {family && (
        <div className="stats-grid">
          <Stat
            icon={UsersRound}
            tone="mint"
            label={user.role === 'guardian' ? 'Linked players' : 'Player profile'}
            value={work.players.length}
            detail="View player details"
            to="/profile"
          />
          <Stat
            icon={CalendarDays}
            tone="blue"
            label="Upcoming events"
            value={upcoming.length}
            detail="Training and matches"
            to="/calendar"
          />
          <Stat
            icon={ClipboardCheck}
            tone="violet"
            label="Attendance rate"
            value={rate}
            detail="Completed sessions"
            to="/attendance"
          />
          <Stat
            icon={ChartNoAxesCombined}
            tone="amber"
            label="Evaluations"
            value={work.evaluations.length}
            detail="View development history"
            to="/development"
          />
        </div>
      )}
      {finance && (
        <div className="stats-grid">
          <Stat
            icon={BadgeDollarSign}
            tone="mint"
            label="Monthly revenue"
            value={money(totalCollected, currency, 0)}
            detail="Net receipts"
            change={revenueChange}
            to="/finance"
          />
          <Stat
            icon={ClipboardCheck}
            tone="blue"
            label="Invoices issued"
            value={work.invoices.length}
            detail="All invoice records"
            to="/finance"
          />
          <Stat
            icon={Clock3}
            tone="amber"
            label="Overdue invoices"
            value={overdue}
            detail="Awaiting settlement"
            to="/finance?status=Overdue"
          />
          <Stat
            icon={BadgeDollarSign}
            tone="violet"
            label="Outstanding balance"
            value={money(open, currency, 0)}
            detail="Across all open invoices"
            to="/finance"
          />
        </div>
      )}
      <div className="dashboard-grid">
        {admin ? (
          <Card
            title="Player enrollment"
            subtitle="Total registrations over time"
            actions={
              <select
                aria-label="Enrollment date range"
                className="compact-select"
                value={range}
                onChange={(event) => setRange(Number(event.target.value))}
              >
                <option value={6}>Last 6 months</option>
                <option value={3}>Last 3 months</option>
                <option value={12}>Last 12 months</option>
              </select>
            }
          >
            <div className="chart-summary">
              <strong>{work.players.length}</strong>
              <span>Total registered</span>
              {growth !== undefined && growth > 0 && (
                <span className="mini-growth">
                  <TrendingUp size={15} /> +{growth}% this month
                </span>
              )}
            </div>
            <div
              className="chart-area"
              role="img"
              aria-label={`Total registered players increased from ${chart[0].count} to ${chart.at(-1)?.count} in the selected period`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chart} margin={{ top: 10, right: 18, bottom: 4, left: -10 }}>
                  <defs>
                    <linearGradient id="enrollment-fill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="3%" stopColor="var(--chart-line)" stopOpacity={0.22} />
                      <stop offset="98%" stopColor="var(--chart-line)" stopOpacity={0.015} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                  <XAxis
                    dataKey="name"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    tickMargin={12}
                    stroke="var(--muted-foreground)"
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    tickMargin={8}
                    stroke="var(--muted-foreground)"
                  />
                  <Tooltip
                    formatter={(value) => [value, 'Registered players']}
                    contentStyle={{
                      background: 'var(--card)',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      color: 'var(--foreground)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="var(--chart-line)"
                    strokeWidth={2.5}
                    fill="url(#enrollment-fill)"
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="chart-footer">
              <span>
                <i /> Registered players
              </span>
              <button type="button" aria-expanded={showTable} onClick={() => setShowTable(!showTable)}>
                {showTable ? 'Hide data' : 'View data'}
              </button>
            </div>
            {showTable && (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Registered players</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chart.map((item) => (
                      <tr key={item.name}>
                        <td>{item.name}</td>
                        <td>{item.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ) : (
          <Card
            title={finance ? 'Invoices needing attention' : coach ? 'Your teams' : 'Player overview'}
            subtitle={finance ? 'Open balances ordered by due date' : undefined}
          >
            {finance
              ? work.invoices
                  .filter((invoice) => balance(invoice, work.payments) > 0)
                  .sort((a, b) => a.due.localeCompare(b.due))
                  .slice(0, 5)
                  .map((invoice) => (
                    <Link
                      to={`/finance?invoice=${invoice.id}`}
                      className="dashboard-list-row"
                      key={invoice.id}
                    >
                      <span className="icon-tile tone-amber">
                        <BadgeDollarSign size={17} />
                      </span>
                      <span>
                        <strong>{invoice.number}</strong>
                        <small>{work.players.find((player) => player.id === invoice.playerId)?.name}</small>
                      </span>
                      <strong>{money(balance(invoice, work.payments), currency)}</strong>
                    </Link>
                  ))
              : (coach ? work.teams : work.players).map((record) => (
                  <Link
                    to={coach ? `/teams/${record.id}` : '/profile'}
                    className="dashboard-list-row"
                    key={record.id}
                  >
                    <Avatar name={record.name} />
                    <span>
                      <strong>{record.name}</strong>
                      <small>{'category' in record ? record.category : record.position}</small>
                    </span>
                    <ArrowUpRight size={16} />
                  </Link>
                ))}
          </Card>
        )}
        {finance ? (
          <Card
            title="Membership plans"
            subtitle="Available billing options"
            actions={<CardLink to="/finance?tab=plans">View plans</CardLink>}
          >
            {work.plans.map((plan) => (
              <div className="dashboard-list-row" key={plan.id}>
                <span className="icon-tile tone-mint">
                  <BadgeDollarSign size={18} />
                </span>
                <span>
                  <strong>{plan.name}</strong>
                  <small>{plan.period}</small>
                </span>
                <strong>{money(plan.fee, currency)}</strong>
              </div>
            ))}
          </Card>
        ) : (
          <Upcoming events={upcoming} work={work} />
        )}
      </div>
      {admin && (
        <div className="dashboard-grid dashboard-lower">
          <Card
            title="Recent activity"
            subtitle="Latest updates across the academy"
            actions={<CardLink to="/settings?tab=audit">View audit log</CardLink>}
          >
            {work.activity.slice(0, 4).map((item) => (
              <div className="dashboard-list-row" key={item.id}>
                <span
                  className={`icon-tile tone-${item.kind === 'money' ? 'amber' : item.kind === 'training' ? 'blue' : 'mint'}`}
                >
                  {item.kind === 'money' ? (
                    <BadgeDollarSign size={17} />
                  ) : item.kind === 'training' ? (
                    <CalendarDays size={17} />
                  ) : (
                    <UserPlus size={17} />
                  )}
                </span>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.detail}</small>
                </span>
                <small>{formatDay(item.date, { day: 'numeric', month: 'short' })}</small>
              </div>
            ))}
          </Card>
          <Card title="Academy operations" subtitle="Follow up on key items">
            <Link className="dashboard-list-row" to="/finance">
              <span className="icon-tile tone-amber">
                <BadgeDollarSign size={17} />
              </span>
              <span>
                <strong>Outstanding balances</strong>
                <small>{overdue} overdue invoices</small>
              </span>
              <strong>{money(open, currency, 0)}</strong>
            </Link>
            <Link className="dashboard-list-row" to="/facilities">
              <span className="icon-tile tone-mint">
                <MapPin size={17} />
              </span>
              <span>
                <strong>Training facilities</strong>
                <small>
                  {work.facilities.filter((facility) => facility.status === 'Available').length} available
                </small>
              </span>
              <Badge value="Active" />
            </Link>
          </Card>
        </div>
      )}
    </>
  );
}
