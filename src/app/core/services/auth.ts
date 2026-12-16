import { Injectable, signal } from '@angular/core';

import { initializeApp } from 'firebase/app';

import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';

import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class Auth {
  private readonly firebaseApp = initializeApp(environment.firebase);

  private readonly firebaseAuth = getAuth(this.firebaseApp);

  private readonly googleProvider = new GoogleAuthProvider();

  private readonly currentUserState = signal<User | null>(null);

  private readonly loadingState = signal<boolean>(true);

  readonly currentUser = this.currentUserState.asReadonly();

  readonly isLoading = this.loadingState.asReadonly();

  constructor() {
    this.initializeAuthentication();
  }

  private initializeAuthentication(): void {
    this.googleProvider.setCustomParameters({
      prompt: 'select_account',
    });

    onAuthStateChanged(this.firebaseAuth, (user) => {
      this.currentUserState.set(user);
      this.loadingState.set(false);
    });
  }

  async signInWithGoogle(): Promise<User> {
    const result = await signInWithPopup(this.firebaseAuth, this.googleProvider);

    this.currentUserState.set(result.user);

    return result.user;
  }

  async logout(): Promise<void> {
    await signOut(this.firebaseAuth);

    this.currentUserState.set(null);
  }

  async waitForAuthentication(): Promise<User | null> {
    await this.firebaseAuth.authStateReady();

    return this.firebaseAuth.currentUser;
  }
}
