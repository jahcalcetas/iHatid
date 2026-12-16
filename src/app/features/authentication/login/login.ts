import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';

import { Auth } from '../../../core/services/auth';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly authService = inject(Auth);

  private readonly router = inject(Router);

  protected readonly appName = 'iHatid';

  protected readonly tagline = 'Delivering messages that matter.';

  protected isSigningIn = false;

  protected loginMessage = '';

  async signInWithGoogle(): Promise<void> {
    if (this.isSigningIn) {
      return;
    }

    this.isSigningIn = true;
    this.loginMessage = '';

    try {
      await this.authService.signInWithGoogle();

      await this.router.navigate(['/dashboard']);
    } catch (error) {
      console.error('Google sign-in failed:', error);

      this.loginMessage = 'Unable to sign in. Please try again.';
    } finally {
      this.isSigningIn = false;
    }
  }
}
