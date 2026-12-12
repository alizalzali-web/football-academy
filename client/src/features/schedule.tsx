import { useState, type FormEvent } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import listPlugin from '@fullcalendar/list';
import timeGridPlugin from '@fullcalendar/timegrid';
import { CalendarDays, Clock3, Download, Goal, MapPin, Plus, UserRound } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useWorkspace } from '@/app/workspace';
import {
  Avatar,
  Badge,
  Card,
  DataTable,
  Empty,
  FormActions,
  FormField,
  PageTitle,
} from '@/components/common';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { attendancePercentage, dateKey, formatDay, formatTime, timestamp } from '@/data/selectors';
import {
  attendanceStatuses,
  type AttendanceStatus,
  type Event,
  type EventDraft,
  type EventType,
} from '@/data/types';
import { saveCsv } from '@/lib/utils';

const typeColors: Record<EventType, string> = {
  Training: '#087950',
  Match: '#365ca7',
  Booking: '#7253a1',
  Maintenance: '#99511e',
};

function dateInput(value: string) {
  const date = new Date(value);
  return `${dateKey(date)}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function EventForm({
  event,
  kind = 'Training',
  close,
}: {
  event?: Event;
  kind?: EventType;
  close: () => void;
}) {
  const { work, run, pending, user } = useWorkspace();
  const [type, setType] = useState<EventType>(event?.type ?? kind);
  const [team, setTeam] = useState(event?.teamId ?? '');
  const [start, setStart] = useState(dateInput(event?.start ?? timestamp(1, 16)));
  const [end, setEnd] = useState(dateInput(event?.end ?? timestamp(1, 17, 30)));
  const [error, setError] = useState('');
  const [external, setExternal] = useState(Boolean(event?.venue && !event.facilityId));
  const sporting = type === 'Training' || type === 'Match';
  const coaches = work.coaches.filter(
    (coach) =>
      !team ||
      work.teams.some(
        (item) => item.id === team && (item.coachId === coach.id || item.assistantIds.includes(coach.id)),
      ),
  );
  const facilityRequired = type !== 'Match' || !external;

  async function submit(eventForm: FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    if (new Date(end) <= new Date(start)) {
      setError('End time must be later than start time.');
      return;
    }
    setError('');
    const form = new FormData(eventForm.currentTarget);
    const field = (key: string) => String(form.get(key) ?? '').trim();
    const value: EventDraft = {
      title: type === 'Match' ? `vs. ${field('opponent')}` : field('title'),
      type,
      teamId: sporting ? team : '',
      coachId: sporting ? field('coach') : '',
      facilityId: facilityRequired ? field('facility') : '',
      start: new Date(start).toISOString(),
      end: new Date(end).toISOString(),
      notes: field('notes'),
    };
    if (type === 'Match')
      Object.assign(value, {
        opponent: field('opponent'),
        venue: field('venue') || undefined,
        home: field('home') === 'Home',
        competition: field('competition'),
      });
    if (await run({ type: 'event.save', id: event?.id, value }, event ? 'Event updated' : 'Event scheduled'))
      close();
  }
  return (
    <Modal
      title={event ? 'Edit event' : 'Schedule event'}
      description="Select a time and the resources needed for this booking."
      onClose={close}
      wide
    >
      <form className="form-grid" onSubmit={submit}>
        <FormField label="Event type">
          <select
            value={type}
            onChange={(e) => setType(e.target.value as EventType)}
            disabled={Boolean(event)}
          >
            <option>Training</option>
            <option>Match</option>
            {user.role === 'administrator' && (
              <>
                <option>Booking</option>
                <option>Maintenance</option>
              </>
            )}
          </select>
        </FormField>
        {type === 'Match' ? (
          <FormField label="Opponent">
            <input name="opponent" defaultValue={event?.opponent} required />
          </FormField>
        ) : (
          <FormField label="Event name">
            <input name="title" defaultValue={event?.title} required />
          </FormField>
        )}
        {sporting && (
          <>
            <FormField label="Team">
              <select value={team} required onChange={(e) => setTeam(e.target.value)}>
                <option value="">Select team</option>
                {work.teams
                  .filter((item) => item.active)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
              </select>
            </FormField>
            <FormField label="Coach">
              <select
                name="coach"
                defaultValue={event?.coachId ?? ''}
                required={type === 'Training'}
                key={team}
              >
                <option value="">Select coach</option>
                {coaches
                  .filter((coach) => coach.active)
                  .map((coach) => (
                    <option key={coach.id} value={coach.id}>
                      {coach.name}
                    </option>
                  ))}
              </select>
            </FormField>
          </>
        )}
        <FormField label="Start time">
          <input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} required />
        </FormField>
        <FormField label="End time" error={error}>
          <input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} required />
        </FormField>
        {type === 'Match' && (
          <>
            <FormField label="Home or away">
              <select name="home" defaultValue={event?.home === false ? 'Away' : 'Home'}>
                <option>Home</option>
                <option>Away</option>
              </select>
            </FormField>
            <FormField label="Competition">
              <select name="competition" defaultValue={event?.competition ?? 'Friendly'}>
                <option>Friendly</option>
                <option>Competitive</option>
              </select>
            </FormField>
            <label className="check-field field-full">
              <input type="checkbox" checked={external} onChange={(e) => setExternal(e.target.checked)} /> Use
              an external venue
            </label>
          </>
        )}
        {facilityRequired ? (
          <FormField label="Facility" full>
            <select name="facility" defaultValue={event?.facilityId ?? ''} required>
              <option value="">Select facility</option>
              {work.facilities
                .filter(
                  (facility) =>
                    facility.status === 'Available' ||
                    (type === 'Maintenance' && facility.status !== 'Retired'),
                )
                .map((facility) => (
                  <option key={facility.id} value={facility.id}>
                    {facility.name}
                  </option>
                ))}
            </select>
          </FormField>
        ) : (
          <FormField label="Venue name" full>
            <input name="venue" defaultValue={event?.venue} required />
          </FormField>
        )}
        <FormField label={type === 'Training' ? 'Objectives and training notes' : 'Notes'} full>
          <textarea name="notes" rows={3} defaultValue={event?.notes} />
        </FormField>
        <FormActions cancel={close} pending={pending} save={event ? 'Save event' : 'Schedule event'} />
      </form>
    </Modal>
  );
}

export function Calendar() {
  const { work, user, run, pending } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [type, setType] = useState('');
  const [facility, setFacility] = useState('');
  const [edit, setEdit] = useState<Event | null>();
  const [confirm, setConfirm] = useState(false);
  const write = user.role === 'administrator' || user.role === 'coach';
  const team = params.get('team') ?? '';
  const current = work.events.find((item) => item.id === params.get('event'));
  const events = work.events.filter(
    (item) =>
      (!team || item.teamId === team) &&
      (!type || item.type === type) &&
      (!facility || item.facilityId === facility),
  );
  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }
  return (
    <>
      <PageTitle
        title="Calendar"
        subtitle="Plan training, fixtures, and facility bookings."
        actions={
          write && (
            <Button onClick={() => setEdit(null)}>
              <Plus size={18} /> Schedule event
            </Button>
          )
        }
      />
      <Card className="calendar-card">
        <div className="table-toolbar">
          <select aria-label="Calendar team" value={team} onChange={(e) => setParam('team', e.target.value)}>
            <option value="">All teams</option>
            {work.teams.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <select aria-label="Calendar event type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All event types</option>
            {Object.keys(typeColors).map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select
            aria-label="Calendar facility"
            value={facility}
            onChange={(e) => setFacility(e.target.value)}
          >
            <option value="">All facilities</option>
            {work.facilities.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className="calendar-content">
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, listPlugin]}
            initialView={window.matchMedia('(max-width: 680px)').matches ? 'listWeek' : 'dayGridMonth'}
            firstDay={1}
            height="auto"
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'dayGridMonth,timeGridWeek,listWeek',
            }}
            buttonText={{ today: 'Today', month: 'Month', week: 'Week', list: 'List' }}
            eventClick={(info) => {
              info.jsEvent.preventDefault();
              setParam('event', info.event.id);
            }}
            eventTimeFormat={{ hour: 'numeric', minute: '2-digit', meridiem: 'short' }}
            events={events.map((item) => ({
              id: item.id,
              title: item.title,
              start: item.start,
              end: item.end,
              url: `?event=${item.id}`,
              color: item.status === 'Cancelled' ? '#64748b' : typeColors[item.type],
            }))}
          />
        </div>
      </Card>
      {current && edit === undefined && (
        <Modal
          title={current.title}
          description={`${current.type} · ${work.teams.find((item) => item.id === current.teamId)?.name ?? 'Facility calendar'}`}
          onClose={() => {
            setParam('event', '');
            setConfirm(false);
          }}
        >
          <div className="event-detail">
            <Badge value={current.status} />
            <p>
              <CalendarDays size={18} /> {formatDay(current.start)}
            </p>
            <p>
              <Clock3 size={18} /> {formatTime(current.start)} – {formatTime(current.end)}
            </p>
            <p>
              <MapPin size={18} />{' '}
              {work.facilities.find((item) => item.id === current.facilityId)?.name ??
                current.venue ??
                'Venue pending'}
            </p>
            {current.coachId && (
              <p>
                <UserRound size={18} />{' '}
                {work.coaches.find((item) => item.id === current.coachId)?.name ?? 'Assigned coach'}
              </p>
            )}
            {current.notes && <p>{current.notes}</p>}
          </div>
          <div className="form-actions">
            {current.type === 'Training' && (
              <Button variant="outline" asChild>
                <Link to={`/attendance?session=${current.id}`}>View attendance</Link>
              </Button>
            )}
            {current.type === 'Match' && (
              <Button variant="outline" asChild>
                <Link to={`/matches?match=${current.id}`}>
                  <Goal size={17} /> Match details
                </Link>
              </Button>
            )}
            {write && current.status === 'Scheduled' && (
              <>
                <Button variant="outline" onClick={() => setEdit(current)}>
                  Edit event
                </Button>
                <Button
                  variant="destructive"
                  disabled={pending}
                  onClick={async () => {
                    if (!confirm) {
                      setConfirm(true);
                      return;
                    }
                    if (await run({ type: 'event.cancel', id: current.id }, 'Event cancelled'))
                      setConfirm(false);
                  }}
                >
                  {confirm ? 'Confirm cancellation' : 'Cancel event'}
                </Button>
              </>
            )}
          </div>
        </Modal>
      )}
      {edit !== undefined && <EventForm event={edit ?? undefined} close={() => setEdit(undefined)} />}
    </>
  );
}

function AttendanceEditor({ event, editable }: { event: Event; editable: boolean }) {
  const { work, run, pending } = useWorkspace();
  const existing = work.attendance.filter((item) => item.eventId === event.id);
  const roster = work.players.filter((player) =>
    event.rosterIds ? event.rosterIds.includes(player.id) : player.active && player.teamId === event.teamId,
  );
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>(() =>
    Object.fromEntries(existing.map((item) => [item.playerId, item.status])),
  );
  const marked = Object.keys(marks).filter((id) => roster.some((player) => player.id === id)).length;
  const available = editable && event.status !== 'Cancelled' && Date.parse(event.start) <= Date.now();
  return (
    <Card title={event.title} subtitle={formatDay(event.start)} actions={<Badge value={event.status} />}>
      {available && (
        <div className="table-toolbar">
          <Button
            variant="outline"
            onClick={() => setMarks(Object.fromEntries(roster.map((player) => [player.id, 'Present'])))}
          >
            Mark all present
          </Button>
          <span>
            {marked} / {roster.length} marked
          </span>
        </div>
      )}
      {!available && editable && event.status === 'Scheduled' && (
        <p className="padded muted">Attendance opens when the session starts.</p>
      )}
      <DataTable
        rows={roster}
        keyOf={(player) => player.id}
        columns={[
          {
            label: 'Player',
            cell: (player) => (
              <span className="identity-cell">
                <Avatar name={player.name} small />
                <strong>{player.name}</strong>
              </span>
            ),
          },
          {
            label: 'Attendance',
            cell: (player) =>
              available ? (
                <select
                  aria-label={`Attendance for ${player.name}`}
                  value={marks[player.id] ?? ''}
                  onChange={(e) => setMarks({ ...marks, [player.id]: e.target.value as AttendanceStatus })}
                >
                  <option value="" disabled>
                    Select status
                  </option>
                  {attendanceStatuses.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              ) : marks[player.id] ? (
                <Badge value={marks[player.id]} />
              ) : (
                '—'
              ),
          },
        ]}
      />
      {available && (
        <div className="card-footer">
          <Button
            disabled={pending || marked !== roster.length || !roster.length}
            onClick={() =>
              run(
                {
                  type: 'attendance.save',
                  id: event.id,
                  value: roster.map((player) => ({
                    eventId: event.id,
                    playerId: player.id,
                    status: marks[player.id],
                  })),
                },
                'Attendance saved',
              )
            }
          >
            Save attendance
          </Button>
        </div>
      )}
    </Card>
  );
}

export function Attendance() {
  const { work, user } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [team, setTeam] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const editable = user.role === 'administrator' || user.role === 'coach';
  const events = work.events
    .filter(
      (event) =>
        event.type === 'Training' &&
        (!team || event.teamId === team) &&
        (!from || dateKey(event.start) >= from) &&
        (!to || dateKey(event.start) <= to),
    )
    .sort((a, b) => b.start.localeCompare(a.start));
  const records = work.attendance.filter((record) =>
    events.some((event) => event.id === record.eventId && event.status === 'Completed'),
  );
  const rate = attendancePercentage(records);
  const selected = events.find((item) => item.id === params.get('session'));
  return (
    <>
      <PageTitle
        title="Attendance"
        subtitle="Mark session attendance and review participation over time."
        actions={
          <Button
            variant="outline"
            onClick={() =>
              saveCsv('pitchpro-attendance.csv', [
                ['Session', 'Date', 'Player', 'Status'],
                ...records.map((record) => {
                  const event = events.find((item) => item.id === record.eventId);
                  return [
                    event?.title ?? '',
                    event ? dateKey(event.start) : '',
                    work.players.find((player) => player.id === record.playerId)?.name ?? '',
                    record.status,
                  ];
                }),
              ])
            }
          >
            <Download size={17} /> Export CSV
          </Button>
        }
      />
      <div className="small-metrics">
        <Card>
          <span>
            Attendance rate<strong>{rate === null ? '—' : `${rate}%`}</strong>
          </span>
        </Card>
        <Card>
          <span>
            Completed sessions<strong>{events.filter((event) => event.status === 'Completed').length}</strong>
          </span>
        </Card>
        <Card>
          <span>
            Marked records<strong>{records.length}</strong>
          </span>
        </Card>
      </div>
      <Card className="list-card">
        <div className="table-toolbar">
          <select
            aria-label="Filter attendance by team"
            value={team}
            onChange={(e) => setTeam(e.target.value)}
          >
            <option value="">All teams</option>
            {work.teams.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <label>
            From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <DataTable
          rows={events}
          keyOf={(event) => event.id}
          columns={[
            { label: 'Session', cell: (event) => <strong>{event.title}</strong> },
            {
              label: 'Team',
              cell: (event) => work.teams.find((item) => item.id === event.teamId)?.name ?? '—',
            },
            { label: 'Date', cell: (event) => formatDay(event.start) },
            { label: 'Status', cell: (event) => <Badge value={event.status} /> },
            {
              label: 'Attendance',
              cell: (event) => (
                <Button size="sm" variant="outline" onClick={() => setParams({ session: event.id })}>
                  {editable ? 'Open roster' : 'View records'}
                </Button>
              ),
            },
          ]}
        />
      </Card>
      {selected && (
        <Modal title="Session attendance" onClose={() => setParams({})} wide>
          <AttendanceEditor key={selected.id} event={selected} editable={editable} />
        </Modal>
      )}
      {!events.length && (
        <div className="sr-only">
          <Empty title="No sessions match these filters" />
        </div>
      )}
    </>
  );
}
