import {
  Activity,
  BadgeDollarSign,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardCheck,
  Goal,
  LayoutGrid,
  MapPin,
  Megaphone,
  Settings,
  ShieldCheck,
  UsersRound,
  UserRoundCog,
  Users,
  ContactRound,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/data/types';

type NavItem = { label: string; path: string; icon: LucideIcon; roles?: Role[] };

export const navigation: { group: string; items: NavItem[] }[] = [
  {
    group: 'Workspace',
    items: [
      { label: 'Overview', path: '/', icon: LayoutGrid },
      { label: 'Players', path: '/players', icon: UsersRound, roles: ['administrator', 'coach'] },
      { label: 'My profile', path: '/profile', icon: ContactRound, roles: ['player', 'guardian'] },
      { label: 'Teams', path: '/teams', icon: ShieldCheck, roles: ['administrator', 'coach'] },
      { label: 'Coaches', path: '/coaches', icon: UserRoundCog, roles: ['administrator'] },
      {
        label: 'Calendar',
        path: '/calendar',
        icon: CalendarDays,
        roles: ['administrator', 'coach', 'player', 'guardian'],
      },
    ],
  },
  {
    group: 'Operations',
    items: [
      {
        label: 'Attendance',
        path: '/attendance',
        icon: ClipboardCheck,
        roles: ['administrator', 'coach', 'player', 'guardian'],
      },
      {
        label: 'Player development',
        path: '/development',
        icon: Activity,
        roles: ['administrator', 'coach', 'player', 'guardian'],
      },
      {
        label: 'Matches',
        path: '/matches',
        icon: Goal,
        roles: ['administrator', 'coach', 'player', 'guardian'],
      },
      { label: 'Facilities', path: '/facilities', icon: MapPin, roles: ['administrator'] },
      {
        label: 'Finance',
        path: '/finance',
        icon: BadgeDollarSign,
        roles: ['administrator', 'finance', 'guardian'],
      },
    ],
  },
  {
    group: 'Insights',
    items: [
      {
        label: 'Reports',
        path: '/reports',
        icon: ChartNoAxesCombined,
        roles: ['administrator', 'coach', 'finance'],
      },
      { label: 'Announcements', path: '/announcements', icon: Megaphone },
    ],
  },
  {
    group: 'Administration',
    items: [
      { label: 'Guardians', path: '/guardians', icon: Users, roles: ['administrator'] },
      { label: 'Settings', path: '/settings', icon: Settings, roles: ['administrator'] },
    ],
  },
];

export const navItems = navigation.flatMap(({ items }) => items);

export function visibleItem(item: NavItem, role: Role) {
  return !item.roles || item.roles.includes(role);
}
