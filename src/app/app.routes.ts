import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth-guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign In | iHatid',
    loadComponent: () =>
      import('./features/authentication/login/login').then((module) => module.Login),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layouts/main-layout/main-layout').then((module) => module.MainLayout),
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        title: 'Dashboard | iHatid',
        loadComponent: () =>
          import('./features/dashboard/dashboard/dashboard').then((module) => module.Dashboard),
      },
      {
        path: 'personalized-sender',
        title: 'Personalized Sender | iHatid',
        loadComponent: () =>
          import('./features/personalized-sender/personalized-sender').then(
            (module) => module.PersonalizedSender,
          ),
      },
      {
        path: 'scheduled-sender',
        title: 'Scheduled Sender | iHatid',
        loadComponent: () =>
          import('./features/scheduled-sender/scheduled-sender').then(
            (module) => module.ScheduledSender,
          ),
      },
      {
        path: 'recipient-directory',
        title: 'GL Directory | iHatid',
        loadComponent: () =>
          import('./features/recipient-directory/recipient-directory').then(
            (module) => module.RecipientDirectory,
          ),
      },
      {
        path: 'email-history',
        title: 'Email History | iHatid',
        loadComponent: () =>
          import('./features/email-history/email-history').then((module) => module.EmailHistory),
      },
      {
        path: 'execution-logs',
        title: 'Execution Logs | iHatid',
        loadComponent: () =>
          import('./features/execution-logs/execution-logs').then((module) => module.ExecutionLogs),
      },
      {
        path: 'settings',
        title: 'Settings | iHatid',
        loadComponent: () =>
          import('./features/settings/settings').then((module) => module.Settings),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];
