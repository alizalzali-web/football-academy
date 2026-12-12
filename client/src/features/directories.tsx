import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ClipboardCheck,
  MapPin,
  Plus,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useWorkspace } from '@/app/workspace';
import {
  Avatar,
  Badge,
  Card,
  Empty,
  FormActions,
  FormField,
  PageTitle,
  SearchField,
} from '@/components/common';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { matchTotals, money } from '@/data/selectors';
import type { Coach, EntityDraft, Facility, Guardian, Plan, Team } from '@/data/types';
import { PlayerForm, PlayerTable } from './players';

type EntityEdit =
  | { kind: 'team'; item?: Team }
  | { kind: 'coach'; item?: Coach }
  | { kind: 'guardian'; item?: Guardian }
  | { kind: 'facility'; item?: Facility }
  | { kind: 'plan'; item?: Plan };

export function EntityForm({ edit, close }: { edit: EntityEdit; close: () => void }) {
  const { work, run, pending } = useWorkspace();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '').trim();
    const number = (name: string) => Number(data.get(name));
    const name = text('name');
    if (!name) return;
    let record: EntityDraft;
    switch (edit.kind) {
      case 'team':
        record = {
          kind: 'team',
          value: {
            name,
            category: text('category'),
            capacity: number('capacity'),
            coachId: text('coach'),
            assistantIds: data
              .getAll('assistant')
              .map(String)
              .filter((assistant) => assistant !== text('coach')),
            color: text('color'),
            active: text('active') === 'Active',
          },
        };
        break;
      case 'coach':
        record = {
          kind: 'coach',
          value: {
            name,
            email: text('email'),
            qualifications: text('qualifications'),
            experience: number('experience'),
            specialty: text('specialty'),
            active: text('active') === 'Active',
          },
        };
        break;
      case 'guardian':
        record = { kind: 'guardian', value: { name, email: text('email'), phone: text('phone') } };
        break;
      case 'facility':
        record = {
          kind: 'facility',
          value: {
            name,
            type: text('type'),
            capacity: number('capacity'),
            status: text('status') as Facility['status'],
          },
        };
        break;
      case 'plan':
        record = {
          kind: 'plan',
          value: {
            name,
            fee: Math.round(number('fee') * 100),
            period: text('period') as Plan['period'],
            active: text('active') === 'Active',
          },
        };
        break;
    }
    if (await run({ type: 'entity.save', id: edit.item?.id, record }, `${name} saved`)) close();
  }
  const item = edit.item;
  return (
    <Modal
      title={`${item ? 'Edit' : 'Add'} ${edit.kind === 'plan' ? 'membership plan' : edit.kind}`}
      onClose={close}
    >
      <form onSubmit={submit} className="form-grid">
        <FormField label="Name" full>
          <input name="name" defaultValue={item?.name} required maxLength={90} />
        </FormField>
        {edit.kind === 'team' && (
          <>
            <FormField label="Age category">
              <select name="category" defaultValue={edit.item?.category ?? 'U12'}>
                {['U8', 'U10', 'U12', 'U14', 'U16', 'U18', 'Senior'].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Capacity">
              <input
                name="capacity"
                type="number"
                min="1"
                max="100"
                defaultValue={edit.item?.capacity ?? 18}
                required
              />
            </FormField>
            <FormField label="Head coach">
              <select name="coach" required defaultValue={edit.item?.coachId ?? ''}>
                <option value="">Select a coach</option>
                {work.coaches
                  .filter((coach) => coach.active)
                  .map((coach) => (
                    <option value={coach.id} key={coach.id}>
                      {coach.name}
                    </option>
                  ))}
              </select>
            </FormField>
            <FormField label="Team color">
              <select name="color" defaultValue={edit.item?.color ?? 'mint'}>
                <option value="mint">Emerald</option>
                <option value="blue">Blue</option>
                <option value="violet">Violet</option>
                <option value="amber">Amber</option>
                <option value="rose">Rose</option>
              </select>
            </FormField>
            <FormField label="Assistant coaches" full>
              <select
                multiple
                className="multi-select"
                name="assistant"
                defaultValue={edit.item?.assistantIds ?? []}
              >
                {work.coaches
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
        {edit.kind === 'coach' && (
          <>
            <FormField label="Email" full>
              <input name="email" type="email" defaultValue={edit.item?.email} required />
            </FormField>
            <FormField label="Qualifications">
              <input name="qualifications" defaultValue={edit.item?.qualifications} required />
            </FormField>
            <FormField label="Years of experience">
              <input
                name="experience"
                type="number"
                min="0"
                max="70"
                defaultValue={edit.item?.experience ?? 0}
                required
              />
            </FormField>
            <FormField label="Specialization" full>
              <input name="specialty" defaultValue={edit.item?.specialty} required />
            </FormField>
          </>
        )}
        {edit.kind === 'guardian' && (
          <>
            <FormField label="Email">
              <input name="email" type="email" defaultValue={edit.item?.email} required />
            </FormField>
            <FormField label="Phone">
              <input name="phone" type="tel" defaultValue={edit.item?.phone} required />
            </FormField>
          </>
        )}
        {edit.kind === 'facility' && (
          <>
            <FormField label="Facility type">
              <select name="type" defaultValue={edit.item?.type ?? 'Outdoor pitch'}>
                <option>Outdoor pitch</option>
                <option>Indoor hall</option>
                <option>Gym</option>
              </select>
            </FormField>
            <FormField label="Capacity">
              <input
                name="capacity"
                type="number"
                min="1"
                max="500"
                defaultValue={edit.item?.capacity ?? 24}
                required
              />
            </FormField>
            <FormField label="Status">
              <select name="status" defaultValue={edit.item?.status ?? 'Available'}>
                <option>Available</option>
                <option>Maintenance</option>
                <option>Retired</option>
              </select>
            </FormField>
          </>
        )}
        {edit.kind === 'plan' && (
          <>
            <FormField label={`Fee (${work.settings.currency})`}>
              <input
                name="fee"
                type="number"
                min="0"
                step="0.01"
                defaultValue={edit.item ? edit.item.fee / 100 : ''}
                required
              />
            </FormField>
            <FormField label="Billing period">
              <select name="period" defaultValue={edit.item?.period ?? 'Monthly'}>
                <option>Monthly</option>
                <option>Quarterly</option>
                <option>Annual</option>
              </select>
            </FormField>
          </>
        )}
        {edit.kind !== 'guardian' && edit.kind !== 'facility' && (
          <FormField label="Status">
            <select name="active" defaultValue={edit.item?.active === false ? 'Inactive' : 'Active'}>
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </FormField>
        )}
        <FormActions cancel={close} pending={pending} />
      </form>
    </Modal>
  );
}

export function Teams() {
  const { work, user } = useWorkspace();
  const [edit, setEdit] = useState(false);
  const [query, setQuery] = useState('');
  const rows = work.teams.filter((team) =>
    `${team.name} ${team.category}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <PageTitle
        title="Teams"
        subtitle="Review age groups, coaches, and team rosters."
        actions={
          user.role === 'administrator' && (
            <Button onClick={() => setEdit(true)}>
              <Plus size={18} /> Create team
            </Button>
          )
        }
      />
      <div className="toolbar standalone">
        <SearchField placeholder="Search teams" value={query} onChange={setQuery} />
      </div>
      <div className="tile-grid">
        {rows.map((team) => {
          const count = work.players.filter((player) => player.teamId === team.id && player.active).length;
          return (
            <Card key={team.id} className="directory-card">
              <div className="directory-icon-row">
                <span className={`directory-icon tone-${team.color}`}>
                  <ShieldCheck size={27} />
                </span>
                <Badge value={team.active ? 'Active' : 'Inactive'} />
              </div>
              <h2>{team.name}</h2>
              <p>{work.coaches.find((coach) => coach.id === team.coachId)?.name ?? 'Coach unassigned'}</p>
              <div className="roster-progress">
                <div>
                  <span>Roster capacity</span>
                  <strong>
                    {count} / {team.capacity}
                  </strong>
                </div>
                <progress value={count} max={team.capacity} aria-label={`${team.name} roster capacity`} />
              </div>
              <Link className="directory-link" to={`/teams/${team.id}`}>
                View team <ArrowUpRight size={17} />
              </Link>
            </Card>
          );
        })}
      </div>
      {!rows.length && (
        <Card>
          <Empty title="No matching teams" />
        </Card>
      )}
      {edit && <EntityForm edit={{ kind: 'team' }} close={() => setEdit(false)} />}
    </>
  );
}

export function TeamDetails() {
  const { id } = useParams();
  const { work, user } = useWorkspace();
  const [editing, setEditing] = useState(false);
  const [registering, setRegistering] = useState(false);
  const team = work.teams.find((record) => record.id === id);
  if (!team)
    return (
      <Card>
        <Empty title="Team not available" />
      </Card>
    );
  const roster = work.players.filter((player) => player.teamId === team.id && player.active);
  const totals = matchTotals(work, team.id);
  return (
    <>
      <Link to="/teams" className="return-link">
        <ArrowLeft size={17} /> All teams
      </Link>
      <PageTitle
        title={team.name}
        subtitle={`${team.category} · ${work.coaches.find((coach) => coach.id === team.coachId)?.name ?? 'Coach unassigned'}`}
        actions={
          user.role === 'administrator' && (
            <>
              <Button variant="outline" onClick={() => setEditing(true)}>
                Edit team
              </Button>
              <Button onClick={() => setRegistering(true)}>
                <Plus size={17} /> Add player
              </Button>
            </>
          )
        }
      />
      <div className="small-metrics">
        <Card>
          <UsersRound size={20} />
          <span>
            Roster
            <strong>
              {roster.length} / {team.capacity}
            </strong>
          </span>
        </Card>
        <Card>
          <ClipboardCheck size={20} />
          <span>
            Wins / draws / losses
            <strong>
              {totals.wins} / {totals.draws} / {totals.losses}
            </strong>
          </span>
        </Card>
        <Card>
          <ShieldCheck size={20} />
          <span>
            Goal difference<strong>{totals.goalsFor - totals.goalsAgainst}</strong>
          </span>
        </Card>
      </div>
      <Card title="Team roster">
        <PlayerTable rows={roster} />
      </Card>
      <div className="toolbar standalone">
        <Button variant="outline" asChild>
          <Link to={`/calendar?team=${team.id}`}>
            <CalendarDays size={17} /> Team calendar
          </Link>
        </Button>
      </div>
      {editing && <EntityForm edit={{ kind: 'team', item: team }} close={() => setEditing(false)} />}
      {registering && <PlayerForm defaultTeam={team.id} close={() => setRegistering(false)} />}
    </>
  );
}

const directoryLabels = { coach: 'Coaches', guardian: 'Guardians', facility: 'Facilities' };

export function Directory({ kind }: { kind: keyof typeof directoryLabels }) {
  const { work } = useWorkspace();
  const [edit, setEdit] = useState<EntityEdit | null>(null);
  const [search, setSearch] = useState('');
  const records = kind === 'coach' ? work.coaches : kind === 'guardian' ? work.guardians : work.facilities;
  const rows = records.filter((item) => item.name.toLowerCase().includes(search.toLowerCase()));
  const description =
    kind === 'coach'
      ? 'Manage coaching staff, qualifications, and team assignments.'
      : kind === 'guardian'
        ? 'Manage family contacts and player guardian links.'
        : 'Manage academy pitches, training spaces, and availability.';
  return (
    <>
      <PageTitle
        title={directoryLabels[kind]}
        subtitle={description}
        actions={
          <Button onClick={() => setEdit({ kind })}>
            <Plus size={18} /> Add {kind}
          </Button>
        }
      />
      <div className="toolbar standalone">
        <SearchField
          placeholder={`Search ${directoryLabels[kind].toLowerCase()}`}
          value={search}
          onChange={setSearch}
        />
      </div>
      <div className="tile-grid">
        {rows.map((record) => (
          <Card key={record.id} className="directory-card">
            <div className="directory-icon-row">
              {'status' in record ? (
                <span className="directory-icon tone-mint">
                  <MapPin size={25} />
                </span>
              ) : (
                <Avatar name={record.name} />
              )}
              {'status' in record && <Badge value={record.status} />}
              {'active' in record && <Badge value={record.active ? 'Active' : 'Inactive'} />}
            </div>
            <h2>{record.name}</h2>
            {'status' in record ? (
              <p>
                {record.type} · {record.capacity} capacity
              </p>
            ) : 'active' in record ? (
              <>
                <p>
                  {record.qualifications} · {record.experience} years
                </p>
                <p>{record.specialty}</p>
                <p>
                  {work.teams
                    .filter((team) => team.coachId === record.id || team.assistantIds.includes(record.id))
                    .map((team) => team.name)
                    .join(', ') || 'No assigned teams'}
                </p>
              </>
            ) : (
              <>
                <p>{record.email}</p>
                <p>{record.phone}</p>
                <p>
                  {work.players.filter((player) => player.guardianIds.includes(record.id)).length} linked
                  players
                </p>
              </>
            )}
            <button
              type="button"
              className="directory-link"
              onClick={() =>
                setEdit(
                  'status' in record
                    ? { kind: 'facility', item: record }
                    : 'active' in record
                      ? { kind: 'coach', item: record }
                      : { kind: 'guardian', item: record },
                )
              }
            >
              Edit {kind} <ArrowUpRight size={16} />
            </button>
          </Card>
        ))}
      </div>
      {!rows.length && (
        <Card>
          <Empty title={`No matching ${directoryLabels[kind].toLowerCase()}`} />
        </Card>
      )}
      {edit && <EntityForm edit={edit} close={() => setEdit(null)} />}
    </>
  );
}

export function Plans({ add }: { add: () => void }) {
  const { work, user } = useWorkspace();
  const [plan, setPlan] = useState<Plan>();
  const write = user.role !== 'guardian';
  return (
    <>
      <div className="tile-grid">
        {work.plans.map((item) => (
          <Card key={item.id} className="directory-card">
            <div className="directory-icon-row">
              <span className="directory-icon tone-mint">
                <ClipboardCheck size={24} />
              </span>
              <Badge value={item.active ? 'Active' : 'Inactive'} />
            </div>
            <h2>{item.name}</h2>
            <p>{item.period}</p>
            <strong className="plan-price">{money(item.fee, work.settings.currency)}</strong>
            {write && (
              <button type="button" className="directory-link" onClick={() => setPlan(item)}>
                Edit plan <ArrowUpRight size={16} />
              </button>
            )}
          </Card>
        ))}
      </div>
      {write && (
        <div className="toolbar standalone">
          <Button onClick={add}>
            <Plus size={17} /> Assign membership
          </Button>
        </div>
      )}
      {plan && <EntityForm edit={{ kind: 'plan', item: plan }} close={() => setPlan(undefined)} />}
    </>
  );
}
