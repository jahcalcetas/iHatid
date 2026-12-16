import { Component, computed, inject } from '@angular/core';

import { RouterLink } from '@angular/router';

import {
  LucideAngularModule,
  Send,
  CalendarClock,
  ContactRound,
  ArrowRight,
  ShieldCheck,
  Sun,
} from 'lucide-angular';

import { Auth } from '../../../core/services/auth';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly authService = inject(Auth);

  protected readonly user = this.authService.currentUser;

  protected readonly firstName = computed(() => {
    const displayName = this.user()?.displayName;

    return displayName ? displayName.trim().split(/\s+/)[0] : 'there';
  });

  protected readonly sunIcon = Sun;

  protected readonly arrowIcon = ArrowRight;

  protected readonly shieldIcon = ShieldCheck;

  protected readonly quickActions = [
    {
      title: 'Personalized Email Sender',
      description: 'Send personalized copies of a single Gmail draft to multiple recipients.',
      buttonLabel: 'Create Campaign',
      route: '/personalized-sender',
      icon: Send,
      style: 'blue',
    },
    {
      title: 'Scheduled Email Sender',
      description: 'Prepare your Gmail draft and configure your preferred sending times.',
      buttonLabel: 'Create Schedule',
      route: '/scheduled-sender',
      icon: CalendarClock,
      style: 'yellow',
    },
    {
      title: 'GL Assistance Directory',
      description: 'Find contact information for senators, party-lists, and assistance offices.',
      buttonLabel: 'Browse Directory',
      route: '/recipient-directory',
      icon: ContactRound,
      style: 'red',
    },
  ];
}
