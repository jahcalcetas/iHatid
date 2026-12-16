import { Component, computed, inject, output, signal } from '@angular/core';

import { Router, RouterLink } from '@angular/router';

import {
  LucideAngularModule,
  Menu,
  ChevronDown,
  Settings,
  LogOut,
  UserRound,
} from 'lucide-angular';

import { Auth } from '../../../core/services/auth';
import { GmailAuth } from '../../../core/services/gmail-auth';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  private readonly authService = inject(Auth);

  private readonly gmailAuth = inject(GmailAuth);

  private readonly router = inject(Router);

  readonly toggleSidebar = output<void>();

  protected readonly user = this.authService.currentUser;

  protected readonly profileMenuOpen = signal(false);

  protected readonly logoutError = signal('');

  protected readonly isSigningOut = signal(false);

  protected readonly menuIcon = Menu;

  protected readonly chevronIcon = ChevronDown;

  protected readonly settingsIcon = Settings;

  protected readonly logoutIcon = LogOut;

  protected readonly userIcon = UserRound;

  protected readonly initials = computed(() => {
    const displayName = this.user()?.displayName;

    if (!displayName) {
      return 'U';
    }

    return displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((name) => name.charAt(0).toUpperCase())
      .join('');
  });

  onToggleSidebar(): void {
    this.toggleSidebar.emit();
  }

  toggleProfileMenu(): void {
    this.profileMenuOpen.update((isOpen) => !isOpen);
  }

  closeProfileMenu(): void {
    this.profileMenuOpen.set(false);
  }

  async logout(): Promise<void> {
    if (this.isSigningOut()) {
      return;
    }

    this.isSigningOut.set(true);
    this.logoutError.set('');

    try {
      this.gmailAuth.clearSession();

      await this.authService.logout();

      this.closeProfileMenu();

      await this.router.navigate(['/login']);
    } catch (error) {
      console.error('Logout failed:', error);

      this.logoutError.set('Unable to sign out. Please try again.');
    } finally {
      this.isSigningOut.set(false);
    }
  }
}
