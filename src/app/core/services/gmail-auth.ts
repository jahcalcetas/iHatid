import { computed, effect, inject, Injectable, signal } from '@angular/core';

import { environment } from '../../../environments/environment';

import { GmailProfile } from '../models/gmail-profile';
import { Auth } from './auth';

@Injectable({
  providedIn: 'root',
})
export class GmailAuth {
  private readonly authService = inject(Auth);

  private accessToken: string | null = null;

  private expirationTimer: ReturnType<typeof setTimeout> | null = null;

  private connectionVersion = 0;

  private readonly profileState = signal<GmailProfile | null>(null);

  private readonly connectingState = signal(false);

  private readonly errorState = signal('');

  readonly profile = this.profileState.asReadonly();

  readonly isConnecting = this.connectingState.asReadonly();

  readonly errorMessage = this.errorState.asReadonly();

  readonly isConnected = computed(() => {
    return this.profileState() !== null;
  });

  constructor() {
    effect(() => {
      const user = this.authService.currentUser();
      const profile = this.profileState();

      if (profile && user?.email?.toLowerCase() !== profile.emailAddress.toLowerCase()) {
        this.clearSession();
      }
    });
  }

  async connect(): Promise<void> {
    if (this.isConnecting()) {
      return;
    }

    const user = this.authService.currentUser();

    if (!user?.email) {
      this.errorState.set('Please sign in to iHatid first.');

      return;
    }

    if (typeof google === 'undefined') {
      this.errorState.set('Google authorization has not loaded. Please refresh the page.');

      return;
    }

    this.clearSession();
    this.errorState.set('');
    this.connectingState.set(true);

    const version = this.connectionVersion;

    try {
      const response = await this.requestAccessToken(user.email);

      if (version !== this.connectionVersion) {
        return;
      }

      const hasRequiredScopes = environment.google.scopes.every((scope) => {
        return google.accounts.oauth2.hasGrantedAllScopes(response, scope);
      });

      if (!hasRequiredScopes) {
        throw new Error('Please allow all required Gmail permissions.');
      }

      const profile = await this.fetchProfile(response.access_token);

      if (version !== this.connectionVersion) {
        return;
      }

      const currentEmail = this.authService.currentUser()?.email;

      if (profile.emailAddress.toLowerCase() !== currentEmail?.toLowerCase()) {
        throw new Error('Please connect the same Gmail account used to sign in to iHatid.');
      }

      this.accessToken = response.access_token;

      this.profileState.set(profile);

      this.scheduleTokenExpiration(Number(response.expires_in));
    } catch (error) {
      if (version === this.connectionVersion) {
        this.clearSession();

        this.errorState.set(error instanceof Error ? error.message : 'Unable to connect Gmail.');
      }
    } finally {
      this.connectingState.set(false);
    }
  }

  private requestAccessToken(email: string): Promise<google.accounts.oauth2.TokenResponse> {
    return new Promise((resolve, reject) => {
      const tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: environment.google.clientId,

        scope: environment.google.scopes.join(' '),

        hint: email,

        include_granted_scopes: false,

        callback: (response) => {
          if (response.error) {
            reject(new Error(response.error_description || response.error));

            return;
          }

          resolve(response);
        },

        error_callback: () => {
          reject(new Error('Google authorization was cancelled or blocked.'));
        },
      });

      tokenClient.requestAccessToken({
        prompt: 'consent',
      });
    });
  }

  private async fetchProfile(token: string): Promise<GmailProfile> {
    const response = await fetch(`${environment.google.gmailApiUrl}/users/me/profile`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error('Unable to retrieve your Gmail profile.');
    }

    return response.json();
  }

  getAccessToken(): string {
    const currentEmail = this.authService.currentUser()?.email;

    const connectedEmail = this.profileState()?.emailAddress;

    if (
      !this.accessToken ||
      !currentEmail ||
      currentEmail.toLowerCase() !== connectedEmail?.toLowerCase()
    ) {
      this.clearSession();

      throw new Error('Please connect your Gmail account first.');
    }

    return this.accessToken;
  }

  private scheduleTokenExpiration(expiresIn: number): void {
    const expiresInMilliseconds = Math.max(0, (expiresIn - 30) * 1000);

    this.expirationTimer = setTimeout(() => {
      this.clearSession();

      this.errorState.set('Your Gmail session has expired. Please reconnect.');
    }, expiresInMilliseconds);
  }

  clearSession(): void {
    this.connectionVersion++;

    if (this.expirationTimer) {
      clearTimeout(this.expirationTimer);

      this.expirationTimer = null;
    }

    this.accessToken = null;

    this.profileState.set(null);
  }

  disconnect(): void {
    const token = this.accessToken;

    this.clearSession();
    this.errorState.set('');

    if (token && typeof google !== 'undefined') {
      google.accounts.oauth2.revoke(token, () => {});
    }
  }
}
