import { Component, input, output } from '@angular/core';

import { RouterLink, RouterLinkActive } from '@angular/router';

import {
  LucideAngularModule,
  LayoutDashboard,
  Send,
  CalendarClock,
  ContactRound,
  History,
  Terminal,
  Settings,
  Mail,
} from 'lucide-angular';

import { USER_NAVIGATION } from '../../../core/constants/navigation';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, LucideAngularModule],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  readonly collapsed = input<boolean>(false);

  readonly navigationSelected = output<void>();

  protected readonly navigationItems = USER_NAVIGATION;

  protected readonly mailIcon = Mail;

  protected readonly icons: Record<string, typeof Mail> = {
    'layout-dashboard': LayoutDashboard,
    send: Send,
    'calendar-clock': CalendarClock,
    'contact-round': ContactRound,
    history: History,
    terminal: Terminal,
    settings: Settings,
  };

  onNavigationSelected(): void {
    this.navigationSelected.emit();
  }
}
