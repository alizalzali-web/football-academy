import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Archive,
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ClipboardCheck,
  Goal,
  Plus,
  UserRound,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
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
  SearchField,
} from '@/components/common';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { ageOn, attendancePercentage, dateKey, formatDay } from '@/data/selectors';
import type { Attendance, Player } from '@/data/types';

const playerSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter a full name.'),
    dob: z.iso
      .date('Enter a valid birth date.')
      .refine((value) => value <= dateKey(), 'Birth date cannot be in the future.'),
    nationality: z.string().trim().min(1, 'Enter a nationality.'),
    position: z.string().min(1, 'Choose a position.'),
    teamId: z.string(),
    guardianIds: z.array(z.string()),
    jersey: z.string().regex(/^(?:[1-9][0-9]?)?$/, 'Use a jersey number between 1 and 99.'),
    foot: z.string(),
    email: z.union([z.email('Enter a valid email.'), z.literal('')]),
    emergency: z.string(),
    height: z.string(),
    weight: z.string(),
  })
  .refine((value) => ageOn(value.dob, dateKey()) >= 18 || value.guardianIds.length > 0, {
    path: ['guardianIds'],
    message: 'Select a guardian for a player under 18.',
  });
type PlayerValues = z.input<typeof playerSchema>;

export function PlayerForm({
  player,
  close,
  defaultTeam,
}: {
  player?: Player;
  close: () => void;
  defaultTeam?: string;
}) {
  const { work, run, pending } = useWorkspace();
  const form = useForm<PlayerValues>({
    resolver: zodResolver(playerSchema),
    defaultValues: {
      name: player?.name ?? '',
      dob: player?.dob ?? '',
      nationality: player?.nationality ?? '',
      position: player?.position ?? '',
      teamId: player?.teamId ?? defaultTeam ?? '',
      guardianIds: player?.guardianIds ?? [],
      jersey: player?.jersey?.toString() ?? '',
      foot: player?.foot ?? 'Right',
      email: player?.email ?? '',
      emergency: player?.emergency ?? '',
      height: player?.height?.toString() ?? '',
      weight: player?.weight?.toString() ?? '',
    },
  });
  const { errors } = form.formState;
  return (
    <Modal
      title={player ? 'Edit player' : 'Register a player'}
      description="Enter the player’s details and team assignment."
      onClose={close}
      wide
    >
      <form
        className="form-grid"
        onSubmit={form.handleSubmit(async (values) => {
          const saved = await run(
            {
              type: 'player.save',
              id: player?.id,
              value: {
                ...values,
                jersey: values.jersey ? Number(values.jersey) : undefined,
                height: values.height ? Number(values.height) : undefined,
                weight: values.weight ? Number(values.weight) : undefined,
                photo: player?.photo,
              },
            },
            player ? 'Player updated' : 'Player registered',
          );
          if (saved) close();
        })}
      >
        <FormField label="Full name" error={errors.name?.message}>
          <input autoComplete="off" placeholder="e.g. Jamie Reed" {...form.register('name')} />
        </FormField>
        <FormField label="Date of birth" error={errors.dob?.message}>
          <input type="date" max={dateKey()} {...form.register('dob')} />
        </FormField>
        <FormField label="Nationality" error={errors.nationality?.message}>
          <input placeholder="Country" {...form.register('nationality')} />
        </FormField>
        <FormField label="Playing position" error={errors.position?.message}>
          <select {...form.register('position')}>
            <option value="">Select position</option>
            {['Goalkeeper', 'Defender', 'Midfielder', 'Forward'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Primary team">
          <select {...form.register('teamId')}>
            <option value="">Unassigned</option>
            {work.teams
              .filter((team) => team.active || player?.teamId === team.id)
              .map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
          </select>
        </FormField>
        <FormField label="Jersey number" error={errors.jersey?.message}>
          <input inputMode="numeric" placeholder="Optional" {...form.register('jersey')} />
        </FormField>
        <FormField label="Guardian links" error={errors.guardianIds?.message} full>
          <select multiple className="multi-select" {...form.register('guardianIds')}>
            {work.guardians.map((guardian) => (
              <option key={guardian.id} value={guardian.id}>
                {guardian.name}
              </option>
            ))}
          </select>
        </FormField>
        <details className="extra-fields field-full">
          <summary>Contact and physical details</summary>
          <div className="form-grid">
            <FormField label="Email" error={errors.email?.message}>
              <input type="email" {...form.register('email')} />
            </FormField>
            <FormField label="Emergency contact">
              <input {...form.register('emergency')} />
            </FormField>
            <FormField label="Preferred foot">
              <select {...form.register('foot')}>
                <option>Right</option>
                <option>Left</option>
                <option>Both</option>
              </select>
            </FormField>
            <FormField label="Height (cm)">
              <input type="number" min="45" max="250" {...form.register('height')} />
            </FormField>
            <FormField label="Weight (kg)">
              <input type="number" min="10" max="250" {...form.register('weight')} />
            </FormField>
          </div>
        </details>
        <FormActions cancel={close} pending={pending} save={player ? 'Save changes' : 'Register player'} />
      </form>
    </Modal>
  );
}

export function Players() {
  const { work, user } = useWorkspace();
  const [search, setSearch] = useState('');
  const [team, setTeam] = useState('');
  const [status, setStatus] = useState('active');
  const [order, setOrder] = useState('recent');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(false);
  const rows = work.players
    .filter(
      (player) =>
        (!team || player.teamId === team) &&
        (status === 'all' || player.active === (status === 'active')) &&
        `${player.name} ${player.registration} ${player.position}`
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    )
    .sort((a, b) => (order === 'name' ? a.name.localeCompare(b.name) : b.joined.localeCompare(a.joined)));
  return (
    <>
      <PageTitle
        title="Players"
        subtitle="Manage player profiles, enrollment, and team assignments."
        actions={
          user.role === 'administrator' && (
            <Button onClick={() => setForm(true)}>
              <Plus size={18} /> Register player
            </Button>
          )
        }
      />
      <Card className="list-card">
        <div className="table-toolbar">
          <SearchField
            value={search}
            placeholder="Search players"
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
          <select
            aria-label="Filter by team"
            value={team}
            onChange={(event) => {
              setTeam(event.target.value);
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
            aria-label="Player status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="active">Active players</option>
            <option value="archived">Archived players</option>
            <option value="all">All statuses</option>
          </select>
          <select aria-label="Sort players" value={order} onChange={(event) => setOrder(event.target.value)}>
            <option value="recent">Recently joined</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
        <PlayerTable rows={rows} page={page} changePage={setPage} />
      </Card>
      {form && <PlayerForm close={() => setForm(false)} />}
    </>
  );
}

export function PlayerTable({
  rows,
  page,
  changePage,
}: {
  rows: Player[];
  page?: number;
  changePage?: (next: number) => void;
}) {
  const { work } = useWorkspace();
  return (
    <DataTable
      rows={rows}
      page={page}
      changePage={changePage}
      keyOf={(player) => player.id}
      columns={[
        {
          label: 'Player',
          cell: (player) => (
            <Link className="identity-cell" to={`/players/${player.id}`}>
              <Avatar name={player.name} photo={player.photo} />
              <span>
                <strong>{player.name}</strong>
                <small>{player.registration}</small>
              </span>
            </Link>
          ),
        },
        {
          label: 'Team',
          cell: (player) => work.teams.find((team) => team.id === player.teamId)?.name ?? 'Unassigned',
        },
        { label: 'Position', cell: (player) => player.position },
        { label: 'Age', cell: (player) => ageOn(player.dob, dateKey()) },
        { label: 'Status', cell: (player) => <Badge value={player.active ? 'Active' : 'Archived'} /> },
        {
          label: 'Profile',
          cell: (player) => (
            <Link className="table-action" aria-label={`View ${player.name}`} to={`/players/${player.id}`}>
              <ArrowUpRight size={17} />
            </Link>
          ),
        },
      ]}
    />
  );
}

export function PlayerProfile({ family = false }: { family?: boolean }) {
  const { id } = useParams();
  const { work, user, run, pending } = useWorkspace();
  const [person, setPerson] = useState('');
  const [edit, setEdit] = useState(false);
  const [archive, setArchive] = useState(false);
  const [tab, setTab] = useState<'Overview' | 'Attendance' | 'Matches'>('Overview');
  const player = family
    ? (work.players.find((item) => item.id === person) ?? work.players[0])
    : work.players.find((item) => item.id === id);
  if (!player)
    return (
      <>
        <PageTitle title="Player profile" />
        <Card>
          <Empty title="Player not available" />
        </Card>
      </>
    );
  const team = work.teams.find((item) => item.id === player.teamId);
  const history = work.attendance.filter((record) => record.playerId === player.id);
  const rate = attendancePercentage(history);
  const matchHistory = work.matches.flatMap((match) =>
    match.lineup
      .filter((entry) => entry.playerId === player.id)
      .map((entry) => ({ ...entry, match, event: work.events.find((event) => event.id === match.eventId) })),
  );
  return (
    <>
      {!family && (
        <Link className="return-link" to="/players">
          <ArrowLeft size={17} /> All players
        </Link>
      )}
      <PageTitle
        title={family ? 'Player profile' : player.name}
        subtitle={
          family
            ? 'Player details and activity history.'
            : `${player.registration} · ${team?.name ?? 'Unassigned'}`
        }
        actions={
          family && user.role === 'guardian' ? (
            <select
              aria-label="Linked player"
              value={player.id}
              onChange={(event) => setPerson(event.target.value)}
            >
              {work.players.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          ) : (
            user.role === 'administrator' && (
              <>
                <Button variant="outline" onClick={() => setEdit(true)}>
                  Edit player
                </Button>
                {player.active && (
                  <Button variant="outline" onClick={() => setArchive(true)}>
                    <Archive size={17} /> Archive
                  </Button>
                )}
              </>
            )
          )
        }
      />
      <Card className="profile-hero">
        <div className="profile-cover">
          <Avatar name={player.name} photo={player.photo} />
          <div>
            <h2>{player.name}</h2>
            <p>
              {player.position} {player.jersey ? `· No. ${player.jersey}` : ''}
            </p>
          </div>
          <Badge value={player.active ? 'Active' : 'Archived'} />
        </div>
        <div className="profile-stats">
          <div>
            <UserRound size={18} />
            <span>
              Team<strong>{team?.name ?? 'Unassigned'}</strong>
            </span>
          </div>
          <div>
            <ClipboardCheck size={18} />
            <span>
              Attendance<strong>{rate === null ? '—' : `${rate}%`}</strong>
            </span>
          </div>
          <div>
            <Goal size={18} />
            <span>
              Match appearances<strong>{matchHistory.filter((entry) => entry.minutes > 0).length}</strong>
            </span>
          </div>
        </div>
      </Card>
      <div className="segmented" aria-label="Profile views">
        {(['Overview', 'Attendance', 'Matches'] as const).map((item) => (
          <button key={item} type="button" aria-pressed={tab === item} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </div>
      {tab === 'Overview' && (
        <div className="equal-grid">
          <Card title="Player details">
            <dl className="detail-list">
              <div>
                <dt>Date of birth</dt>
                <dd>
                  {formatDay(player.dob)} · {ageOn(player.dob, dateKey())} years
                </dd>
              </div>
              <div>
                <dt>Nationality</dt>
                <dd>{player.nationality}</dd>
              </div>
              <div>
                <dt>Preferred foot</dt>
                <dd>{player.foot}</dd>
              </div>
              <div>
                <dt>Registration date</dt>
                <dd>{formatDay(player.joined)}</dd>
              </div>
              {user.role === 'administrator' && (
                <div>
                  <dt>Guardians</dt>
                  <dd>
                    {player.guardianIds
                      .map((guardianId) => work.guardians.find((item) => item.id === guardianId)?.name)
                      .filter(Boolean)
                      .join(', ') || '—'}
                  </dd>
                </div>
              )}
            </dl>
          </Card>
          <Card title="Development" subtitle="Coach evaluations and goals">
            <p className="padded">
              {work.evaluations.filter((evaluation) => evaluation.playerId === player.id).length} evaluations
              recorded.
            </p>
            <div className="card-footer">
              <Button asChild variant="outline">
                <Link to={`/development?player=${player.id}`}>
                  View development <ChevronDown size={15} />
                </Link>
              </Button>
            </div>
          </Card>
        </div>
      )}
      {tab === 'Attendance' && (
        <Card title="Attendance history">
          <DataTable<Attendance>
            rows={history}
            keyOf={(record) => record.eventId}
            columns={[
              {
                label: 'Session',
                cell: (record) =>
                  work.events.find((event) => event.id === record.eventId)?.title ?? 'Training session',
              },
              { label: 'Status', cell: (record) => <Badge value={record.status} /> },
            ]}
          />
        </Card>
      )}
      {tab === 'Matches' && (
        <Card title="Match appearances">
          <DataTable
            rows={matchHistory}
            keyOf={(entry) => entry.match.eventId}
            columns={[
              { label: 'Fixture', cell: (entry) => entry.event?.title ?? 'Football match' },
              { label: 'Minutes', cell: (entry) => entry.minutes },
              { label: 'Goals', cell: (entry) => entry.goals },
              { label: 'Assists', cell: (entry) => entry.assists },
            ]}
          />
        </Card>
      )}
      {edit && <PlayerForm player={player} close={() => setEdit(false)} />}
      {archive && (
        <Modal
          title="Archive player"
          description={`${player.name} will be removed from new team activities. Previous results stay in the player history.`}
          onClose={() => setArchive(false)}
        >
          <div className="form-actions">
            <Button variant="outline" onClick={() => setArchive(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={async () => {
                if (await run({ type: 'player.archive', id: player.id }, 'Player archived'))
                  setArchive(false);
              }}
            >
              Archive player
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
