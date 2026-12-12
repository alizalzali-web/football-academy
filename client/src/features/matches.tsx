import { useState } from 'react';
import { CalendarDays, Goal, MapPin, Plus, ShieldCheck } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useWorkspace } from '@/app/workspace';
import { Avatar, Badge, Card, DataTable, FormField, PageTitle } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { formatDay, formatTime, matchTotals } from '@/data/selectors';
import type { Event, LineupPlayer } from '@/data/types';
import { EventForm } from './schedule';

function MatchEditor({ event, close, write }: { event: Event; close: () => void; write: boolean }) {
  const { work, run, pending } = useWorkspace();
  const snapshot = work.matches.find((match) => match.eventId === event.id);
  const [formation, setFormation] = useState(snapshot?.formation ?? '4-3-3');
  const [lineup, setLineup] = useState(snapshot?.lineup ?? []);
  const [us, setUs] = useState(snapshot?.us?.toString() ?? '');
  const [them, setThem] = useState(snapshot?.them?.toString() ?? '');
  const [notes, setNotes] = useState(snapshot?.notes ?? '');
  const [tab, setTab] = useState<'Lineup' | 'Statistics'>('Lineup');
  const allowed = work.players.filter((player) =>
    event.rosterIds ? event.rosterIds.includes(player.id) : player.teamId === event.teamId && player.active,
  );
  const allowedIds = new Set(allowed.map((player) => player.id));
  const invalid = lineup.filter((entry) => !allowedIds.has(entry.playerId));
  const roster = allowed.filter((player) => write || lineup.some((entry) => entry.playerId === player.id));
  const team = work.teams.find((item) => item.id === event.teamId);
  const editable = write && event.status !== 'Cancelled';

  function update(playerId: string, value: Partial<Omit<LineupPlayer, 'playerId'>> | null) {
    setLineup((current) => {
      const entry = current.find((item) => item.playerId === playerId);
      if (!value) return current.filter((item) => item.playerId !== playerId);
      const data: LineupPlayer = {
        playerId,
        role: 'Starter',
        minutes: 0,
        goals: 0,
        assists: 0,
        yellow: 0,
        red: 0,
        ...entry,
        ...value,
      };
      return [...current.filter((item) => item.playerId !== playerId), data];
    });
  }

  async function save(finalize: boolean) {
    if (
      await run(
        {
          type: 'match.save',
          id: event.id,
          finalize,
          value: {
            formation,
            us: us === '' ? undefined : Number(us),
            them: them === '' ? undefined : Number(them),
            lineup,
            notes,
          },
        },
        finalize ? 'Match result saved' : 'Lineup saved',
      )
    )
      close();
  }

  return (
    <Modal
      title={event.title}
      description={`${team?.name ?? 'Team'} · ${event.competition ?? 'Match'} · ${event.home === false ? 'Away' : 'Home'}`}
      onClose={close}
      wide
    >
      <div className="match-summary">
        <span>
          <CalendarDays size={17} /> {formatDay(event.start)} · {formatTime(event.start)}
        </span>
        <span>
          <MapPin size={17} />{' '}
          {work.facilities.find((facility) => facility.id === event.facilityId)?.name ??
            event.venue ??
            'Venue pending'}
        </span>
        <Badge value={event.status} />
      </div>
      {editable && (
        <div className="form-grid">
          <FormField label="Formation">
            <select value={formation} onChange={(e) => setFormation(e.target.value)}>
              <option>4-3-3</option>
              <option>4-4-2</option>
              <option>4-2-3-1</option>
              <option>3-5-2</option>
              <option>3-4-3</option>
              <option>2-3-1</option>
            </select>
          </FormField>
          <div className="score-input">
            <FormField label="Our score">
              <input type="number" min="0" max="99" value={us} onChange={(e) => setUs(e.target.value)} />
            </FormField>
            <FormField label="Opponent score">
              <input type="number" min="0" max="99" value={them} onChange={(e) => setThem(e.target.value)} />
            </FormField>
          </div>
        </div>
      )}
      {!editable && (
        <p className="lineup-score">
          {snapshot?.us ?? '—'} : {snapshot?.them ?? '—'} <small>{formation}</small>
        </p>
      )}
      {invalid.length > 0 && editable && (
        <div className="inline-error">
          <p>{invalid.length} lineup entries are no longer eligible.</p>
          <Button
            variant="outline"
            onClick={() => setLineup(lineup.filter((entry) => allowedIds.has(entry.playerId)))}
          >
            Remove ineligible entries
          </Button>
        </div>
      )}
      <div className="segmented">
        <button type="button" aria-pressed={tab === 'Lineup'} onClick={() => setTab('Lineup')}>
          Lineup
        </button>
        <button type="button" aria-pressed={tab === 'Statistics'} onClick={() => setTab('Statistics')}>
          Player statistics
        </button>
      </div>
      {tab === 'Lineup' ? (
        <DataTable
          rows={roster}
          keyOf={(player) => player.id}
          columns={[
            {
              label: 'Player',
              cell: (player) => (
                <span className="identity-cell">
                  <Avatar name={player.name} small />
                  {player.name}
                </span>
              ),
            },
            { label: 'Position', cell: (player) => player.position },
            {
              label: 'Lineup',
              cell: (player) => {
                const role = lineup.find((item) => item.playerId === player.id)?.role ?? '';
                return editable ? (
                  <select
                    aria-label={`Lineup role for ${player.name}`}
                    value={role}
                    onChange={(e) =>
                      update(
                        player.id,
                        e.target.value ? { role: e.target.value as LineupPlayer['role'] } : null,
                      )
                    }
                  >
                    <option value="">Not selected</option>
                    <option>Starter</option>
                    <option>Substitute</option>
                  </select>
                ) : (
                  role || '—'
                );
              },
            },
          ]}
        />
      ) : (
        <DataTable
          rows={lineup}
          keyOf={(entry) => entry.playerId}
          columns={[
            {
              label: 'Player',
              cell: (entry) => work.players.find((player) => player.id === entry.playerId)?.name ?? 'Player',
            },
            ...(['minutes', 'goals', 'assists', 'yellow', 'red'] as const).map((field) => ({
              label: field[0].toUpperCase() + field.slice(1),
              cell: (entry: LineupPlayer) =>
                editable ? (
                  <input
                    type="number"
                    className="stat-input"
                    aria-label={`${field} for ${work.players.find((player) => player.id === entry.playerId)?.name ?? 'player'}`}
                    min="0"
                    max={field === 'minutes' ? 150 : 20}
                    value={entry[field]}
                    onChange={(e) => update(entry.playerId, { [field]: Math.max(0, Number(e.target.value)) })}
                  />
                ) : (
                  entry[field]
                ),
            })),
          ]}
        />
      )}
      {editable ? (
        <>
          <FormField label="Match notes" full>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </FormField>
          <div className="form-actions">
            <Button variant="outline" onClick={close}>
              Close
            </Button>
            <Button variant="outline" disabled={pending || invalid.length > 0} onClick={() => save(false)}>
              Save lineup
            </Button>
            <Button
              disabled={
                pending ||
                invalid.length > 0 ||
                !us ||
                !them ||
                Number(us) < 0 ||
                Number(them) < 0 ||
                Date.parse(event.start) > Date.now()
              }
              onClick={() => save(true)}
            >
              Save result
            </Button>
          </div>
        </>
      ) : (
        notes && <p className="padded muted">{notes}</p>
      )}
    </Modal>
  );
}

export function Matches() {
  const { work, user } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [team, setTeam] = useState('');
  const [status, setStatus] = useState('Scheduled');
  const [create, setCreate] = useState(false);
  const [page, setPage] = useState(1);
  const write = user.role === 'administrator' || user.role === 'coach';
  const current = work.events.find((event) => event.type === 'Match' && event.id === params.get('match'));
  const rows = work.events
    .filter(
      (event) =>
        event.type === 'Match' && (!team || event.teamId === team) && (!status || event.status === status),
    )
    .sort((a, b) =>
      status === 'Scheduled' ? a.start.localeCompare(b.start) : b.start.localeCompare(a.start),
    );
  const totals = team ? matchTotals(work, team) : undefined;
  return (
    <>
      <PageTitle
        title="Matches"
        subtitle="Manage fixtures, lineups, results, and player appearances."
        actions={
          write && (
            <Button onClick={() => setCreate(true)}>
              <Plus size={18} /> Schedule match
            </Button>
          )
        }
      />
      {totals && (
        <div className="small-metrics">
          <Card>
            <Goal size={20} />
            <span>
              Goals for<strong>{totals.goalsFor}</strong>
            </span>
          </Card>
          <Card>
            <ShieldCheck size={20} />
            <span>
              Goals against<strong>{totals.goalsAgainst}</strong>
            </span>
          </Card>
          <Card>
            <span>
              Wins / draws / losses
              <strong>
                {totals.wins} / {totals.draws} / {totals.losses}
              </strong>
            </span>
          </Card>
        </div>
      )}
      <Card className="list-card">
        <div className="table-toolbar">
          <select
            aria-label="Match team"
            value={team}
            onChange={(e) => {
              setTeam(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All teams</option>
            {work.teams.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Match status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option>Scheduled</option>
            <option>Completed</option>
            <option>Cancelled</option>
          </select>
        </div>
        <DataTable
          rows={rows}
          keyOf={(record) => record.id}
          page={page}
          changePage={setPage}
          columns={[
            {
              label: 'Fixture',
              cell: (event) => (
                <span className="identity-cell">
                  <span className="icon-tile tone-blue">
                    <Goal size={18} />
                  </span>
                  <span>
                    <strong>{event.title}</strong>
                    <small>
                      {event.competition} · {event.home ? 'Home' : 'Away'}
                    </small>
                  </span>
                </span>
              ),
            },
            {
              label: 'Team',
              cell: (event) => work.teams.find((item) => item.id === event.teamId)?.name ?? '—',
            },
            { label: 'Kickoff', cell: (event) => `${formatDay(event.start)} · ${formatTime(event.start)}` },
            { label: 'Status', cell: (event) => <Badge value={event.status} /> },
            {
              label: 'Match',
              cell: (event) => (
                <Button size="sm" variant="outline" onClick={() => setParams({ match: event.id })}>
                  View match
                </Button>
              ),
            },
          ]}
        />
      </Card>
      {create && <EventForm kind="Match" close={() => setCreate(false)} />}
      {current && <MatchEditor key={current.id} event={current} close={() => setParams({})} write={write} />}
    </>
  );
}
