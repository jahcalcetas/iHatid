import { NavigationItem } from '../models/navigation-item';

export const USER_NAVIGATION: NavigationItem[] = [
  {
    label: 'Dashboard',
    route: '/dashboard',
    icon: 'layout-dashboard',
  },
  {
    label: 'Personalized Sender',
    route: '/personalized-sender',
    icon: 'send',
  },
  {
    label: 'Scheduled Sender',
    route: '/scheduled-sender',
    icon: 'calendar-clock',
  },
  {
    label: 'GL Directory',
    route: '/recipient-directory',
    icon: 'contact-round',
  },
  {
    label: 'Email History',
    route: '/email-history',
    icon: 'history',
  },
  {
    label: 'Execution Logs',
    route: '/execution-logs',
    icon: 'terminal',
  },
  {
    label: 'Settings',
    route: '/settings',
    icon: 'settings',
  },
];
