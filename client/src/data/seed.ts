import { addDays, dateKey, timestamp } from './selectors';
import {
  ratingNames,
  type Evaluation,
  type Event,
  type Player,
  type Role,
  type Session,
  type Workspace,
} from './types';

const people = [
  'Nil',
  'Martí',
  'Ivet',
  'Pau',
  'Aina',
  'Oriol',
  'Marc',
  'Núria',
  'Arnau',
  'Júlia',
  'Amir',
  'Èric',
  'Pol',
  'Laia',
  'Jan',
  'Nadia',
  'Ona',
  'Bruno',
  'Roc',
  'Clàudia',
];
const surnames = [
  'Bosch',
  'Puig',
  'Solé',
  'Vidal',
  'Navarro',
  'Costa',
  'Ribas',
  'Mansour',
  'Vives',
  'Santos',
  'Fabra',
  'Nassar',
  'Prats',
  'Soto',
  'Vila',
  'Torres',
  'Farah',
  'Feliu',
  'Pujol',
  'Mas',
  'Chen',
  'Amari',
  'Riera',
  'Borràs',
  'Kim',
  'Diallo',
  'Saad',
  'Noguer',
  'Sala',
  'Leung',
];
const categories = ['U10', 'U12', 'U14', 'U16', 'U18', 'Senior'];
const clubs = ['Girona FC', 'RCD Espanyol', 'CF Damm', 'CE Sabadell'];
const positions = ['Goalkeeper', 'Defender', 'Midfielder', 'Forward'];
const countries = ['Spain', 'Spain', 'Spain', 'Portugal', 'Spain', 'France', 'Spain', 'Morocco'];
const coachNames = [
  'Marc Esteve',
  'Clara Pons',
  'Dani Ferrer',
  'Marta Vidal',
  'Rafael Costa',
  'Nabil Farah',
  'Elena Roca',
  'Sami Nassar',
];

export const demoSessions: Record<Role, Session> = {
  administrator: {
    id: 'demo-admin',
    name: 'Àlex Soler',
    role: 'administrator',
    email: 'alex@pitchpro.example',
  },
  coach: {
    id: 'demo-coach',
    name: coachNames[2],
    role: 'coach',
    email: 'daniel@pitchpro.example',
    coachId: 'c-2',
  },
  player: {
    id: 'demo-player',
    name: `${people[2]} ${surnames[2]}`,
    role: 'player',
    email: 'ivet@pitchpro.example',
    playerIds: ['p-2'],
  },
  guardian: {
    id: 'demo-guardian',
    name: `Marina ${surnames[2]}`,
    role: 'guardian',
    email: 'marina@pitchpro.example',
    playerIds: ['p-2', 'p-32'],
  },
  finance: { id: 'demo-finance', name: 'Júlia Vidal', role: 'finance', email: 'julia@pitchpro.example' },
};

export function seedWorkspace(): Workspace {
  const now = new Date();
  const season = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  const teams: Workspace['teams'] = categories.map((category, index) => ({
    id: `t-${index}`,
    name: category === 'Senior' ? 'Barça Atlètic' : `Barça ${category}`,
    category,
    coachId: `c-${index}`,
    assistantIds: index < 2 ? [`c-${index + 6}`] : [],
    capacity: [16, 18, 20, 20, 22, 24][index],
    color: ['blue', 'rose', 'blue', 'rose', 'blue', 'violet'][index],
    active: true,
  }));
  const guardians: Workspace['guardians'] = surnames.map((surname, index) => ({
    id: `g-${index}`,
    name:
      index === 2
        ? demoSessions.guardian.name
        : `${['Ariadna', 'Samira', 'Lluís', 'Adrià', 'Rana'][index % 5]} ${surname}`,
    email: index === 2 ? demoSessions.guardian.email : `guardian${index + 1}@pitchpro.example`,
    phone: `+1 202-555-${String(101 + index).padStart(4, '0')}`,
  }));
  const coaches: Workspace['coaches'] = coachNames.map((name, index) => ({
    id: `c-${index}`,
    name,
    email: index === 2 ? demoSessions.coach.email : `coach${index + 1}@pitchpro.example`,
    qualifications: index < 3 ? 'UEFA B' : 'UEFA C',
    experience: index + 3,
    specialty: ['Technical development', 'Youth coaching', 'Tactical development', 'Conditioning'][index % 4],
    active: true,
  }));
  const players: Player[] = Array.from({ length: 60 }, (_, index) => {
    const team = index % 6;
    const age = team === 5 ? 19 + (index % 5) : 8 + team * 2 + (index % 2);
    const offset = index === 2 ? 175 : index < 5 ? index + 1 : 15 + ((index * 7) % 194);
    return {
      id: `p-${index}`,
      registration: `PP-${String(index + 101).padStart(4, '0')}`,
      name: `${people[index % people.length]} ${surnames[index % surnames.length]}`,
      dob: `${season - age}-0${2 + (index % 4)}-${String(10 + (index % 17))}`,
      nationality: countries[(index + Math.floor(index / categories.length)) % countries.length],
      position: positions[(index + 2) % positions.length],
      teamId: `t-${team}`,
      jersey: Math.floor(index / 6) + 1,
      guardianIds: team === 5 ? [] : [`g-${index % 30}`],
      joined: dateKey(addDays(now, -offset)),
      active: true,
      foot: index % 4 === 0 ? 'Left' : 'Right',
      email: index === 2 ? demoSessions.player.email : `player${index + 1}@pitchpro.example`,
      emergency: '',
    };
  });
  const facilities: Workspace['facilities'] = [
    { id: 'f-0', name: 'Camp Tito Vilanova', type: 'Outdoor pitch', capacity: 28, status: 'Available' },
    {
      id: 'f-1',
      name: 'Ciutat Esportiva · Pitch 3',
      type: 'Outdoor pitch',
      capacity: 24,
      status: 'Available',
    },
    { id: 'f-2', name: 'Estadi Johan Cruyff', type: 'Outdoor pitch', capacity: 28, status: 'Available' },
    { id: 'f-3', name: 'Ciutat Esportiva · Gym', type: 'Gym', capacity: 14, status: 'Maintenance' },
  ];
  const sessions: Event[] = Array.from({ length: 40 }, (_, index) => {
    const team = (index + 2) % 6;
    const day = index < 6 ? [0, 1, 3, 5, 7, 9][index] : -(index - 5) * 3;
    const start = index === 0 ? 17 : 16;
    return {
      id: `tr-${index}`,
      title: [
        'Rondo & Possession',
        'Speed & Ball Control',
        'Final-third Combinations',
        'Build-up Under Pressure',
        'Pressing & Defensive Shape',
        'Match Preparation',
      ][index % 6],
      type: 'Training',
      teamId: `t-${team}`,
      coachId: `c-${team}`,
      facilityId: `f-${index % 2}`,
      start: timestamp(day, start),
      end: timestamp(day, start + 1, 30),
      status: index < 6 ? 'Scheduled' : 'Completed',
      notes: 'Ball mastery, small-group positional play, and a short-sided game.',
      rosterIds:
        index >= 6
          ? players
              .filter(
                (player) => player.teamId === `t-${team}` && player.joined <= dateKey(timestamp(day, start)),
              )
              .map((player) => player.id)
          : undefined,
    };
  });
  const matchEvents: Event[] = Array.from({ length: 15 }, (_, index) => {
    const team = (index + 2) % 6;
    const day = index < 3 ? [2, 6, 11][index] : -((index - 2) * 7 + 1);
    const opponent = clubs[index % clubs.length];
    const home = index % 3 !== 1;
    return {
      id: `m-${index}`,
      title: `vs. ${opponent}`,
      type: 'Match',
      teamId: `t-${team}`,
      coachId: `c-${team}`,
      facilityId: home ? 'f-2' : '',
      venue: home ? undefined : `${opponent} training ground`,
      start: timestamp(day, 10),
      end: timestamp(day, 12),
      status: index < 3 ? 'Scheduled' : 'Completed',
      notes: '',
      opponent,
      home,
      competition: index % 2 ? 'Friendly' : 'Competitive',
      rosterIds:
        index >= 3
          ? players
              .filter(
                (player) => player.teamId === `t-${team}` && player.joined <= dateKey(timestamp(day, 10)),
              )
              .map((player) => player.id)
          : undefined,
    };
  });
  const events = [...sessions, ...matchEvents];
  const attendance: Workspace['attendance'] = sessions
    .filter((event) => event.status === 'Completed')
    .flatMap((event, index) =>
      (event.rosterIds ?? [])
        .filter((id) => {
          const player = players.find((person) => person.id === id);
          return player && player.joined <= dateKey(event.start);
        })
        .map((playerId, row) => ({
          eventId: event.id,
          playerId,
          status:
            (row + 2 * index) % 17 === 0
              ? 'Absent'
              : (row + index) % 13 === 0
                ? 'Late'
                : (row + index) % 19 === 0
                  ? 'Excused'
                  : 'Present',
        })),
    );
  const evaluations: Evaluation[] = players.slice(0, 42).flatMap((player, index) =>
    [0, 1, 2]
      .filter((sample) => player.joined <= dateKey(timestamp(-1 - sample * 28)))
      .map((sample) => ({
        id: `eval-${index}-${sample}`,
        playerId: player.id,
        coachId: `c-${index % 6}`,
        date: timestamp(-1 - sample * 28),
        scores: Object.fromEntries(
          ratingNames.map((label, metric) => [label, 6 + ((index + metric * 3) % 4) - sample]),
        ) as Evaluation['scores'],
        feedback: 'Makes good decisions under pressure and responds well to coaching.',
        strengths: 'Scanning and quick combinations.',
        improvements: 'First touch when receiving across the body.',
      })),
  );
  const plans: Workspace['plans'] = [
    { id: 'plan-0', name: 'Academy Monthly', fee: 9500, period: 'Monthly', active: true },
    { id: 'plan-1', name: 'Performance Quarterly', fee: 24000, period: 'Quarterly', active: true },
    { id: 'plan-2', name: 'Full Season', fee: 78000, period: 'Annual', active: true },
  ];
  const memberships = players.map((player, index) => ({
    id: `mem-${index}`,
    playerId: player.id,
    planId: plans[index % 3].id,
    starts: player.joined,
  }));
  const invoices = players.slice(0, 44).map((player, index) => ({
    id: `inv-${index}`,
    number: `INV-${String(301 + index).padStart(4, '0')}`,
    playerId: player.id,
    planId: plans[index % 3].id,
    due: dateKey(addDays(now, (index % 5) * 4 - 8)),
    issued: dateKey(addDays(now, -14)),
    subtotal: plans[index % 3].fee,
    discount: index % 9 === 0 ? 500 : 0,
  }));
  const payments: Workspace['payments'] = invoices.flatMap((invoice, index) =>
    index % 4 === 0
      ? []
      : [
          {
            id: `receipt-${index + 301}`,
            invoiceId: invoice.id,
            amount: index % 4 === 1 ? 4500 : invoice.subtotal - invoice.discount,
            method: index % 2 ? ('Bank transfer' as const) : ('Cash' as const),
            date: timestamp(-(index % Math.min(now.getDate(), 14)), 10),
          },
        ],
  );
  return {
    players,
    guardians,
    coaches,
    teams,
    facilities,
    events,
    attendance,
    evaluations,
    memberships,
    plans,
    invoices,
    payments,
    matches: matchEvents
      .filter((event) => event.status === 'Completed')
      .map((event, index) => ({
        eventId: event.id,
        formation: '4-3-3',
        us: index % 5,
        them: index % 3,
        notes: 'Match review available at the next training session.',
        lineup: (event.rosterIds ?? []).map((playerId, row) => ({
          playerId,
          role: row < 8 ? 'Starter' : 'Substitute',
          minutes: row < 8 ? 80 : 18,
          goals: row < index % 5 ? 1 : 0,
          assists: row === 4 && index % 5 ? 1 : 0,
          yellow: 0,
          red: 0,
        })),
      })),
    goals: [
      {
        id: 'g-dev-1',
        playerId: 'p-2',
        target: 'Complete 20 weak-foot passes under pressure.',
        due: dateKey(addDays(now, 14)),
        completed: false,
      },
    ],
    announcements: [
      {
        id: 'a-1',
        title: 'Matchday arrival times',
        message:
          'For home fixtures, meet at the Estadi Johan Cruyff 30 minutes before kickoff for kit checks.',
        audience: 'Academy',
        target: '',
        date: timestamp(0, 8),
      },
      {
        id: 'a-2',
        title: 'Training gear collection',
        message: 'Collect training gear at Ciutat Esportiva before the next Barça U14 session.',
        audience: 'Team',
        target: 't-2',
        date: timestamp(-2, 12),
      },
      {
        id: 'a-3',
        title: 'Monthly coaching meeting',
        message: 'Review your team attendance and development goals before the staff meeting.',
        audience: 'Role',
        target: 'coach',
        date: timestamp(-4, 12),
      },
    ],
    activity: [
      {
        id: 'act-1',
        title: 'New player registered',
        detail: `${players[1].name} joined ${teams[1].name}.`,
        actor: demoSessions.administrator.name,
        date: timestamp(0, 9),
        kind: 'player',
      },
      {
        id: 'act-2',
        title: 'Training session scheduled',
        detail: `${sessions[0].title} at ${facilities[0].name}.`,
        actor: demoSessions.coach.name,
        date: timestamp(-1, 15),
        kind: 'training',
      },
      {
        id: 'act-3',
        title: 'Membership payment recorded',
        detail: 'A bank transfer was applied to INV-0303.',
        actor: demoSessions.finance.name,
        date: timestamp(-2, 12),
        kind: 'money',
      },
    ],
    settings: {
      name: 'FC Barcelona · La Masia',
      currency: 'EUR',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  };
}
