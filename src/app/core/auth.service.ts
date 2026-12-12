import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { AuthResponse } from './models';

interface Session {
  token: string;
  email: string;
  role: string;
  expiresAt: number;
}

const STORAGE_KEY = 'azure-stay-session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly state = signal<Session | null>(this.load());

  /** Reactive view of the signed-in user, for templates. */
  readonly session = this.state.asReadonly();

  isLoggedIn(): boolean {
    return this.token() !== null;
  }

  /** True for a signed-in ADMIN. The gateway enforces this too; this only decides what the UI shows. */
  isAdmin(): boolean {
    return this.token() !== null && this.state()?.role === 'ADMIN';
  }

  token(): string | null {
    const s = this.state();
    if (!s) {
      return null;
    }
    if (Date.now() >= s.expiresAt) {
      this.clear();
      return null;
    }
    return s.token;
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', { email, password }).pipe(tap(r => this.accept(r)));
  }

  register(fullName: string, email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/register', { fullName, email, password })
      .pipe(tap(r => this.accept(r)));
  }

  verifyMfa(challengeId: string, code: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/mfa/verify', { challengeId, code }).pipe(tap(r => this.accept(r)));
  }

  setMfa(enabled: boolean, password: string): Observable<{ mfaEnabled: boolean }> {
    return this.http.post<{ mfaEnabled: boolean }>('/api/auth/mfa/settings', { enabled, password });
  }

  logout(returnUrl?: string): void {
    this.clear();
    void this.router.navigate(['/login'], returnUrl ? { queryParams: { returnUrl } } : {});
  }

  private accept(r: AuthResponse): void {
    if (r.mfaRequired || !r.accessToken) {
      return;
    }
    const session: Session = {
      token: r.accessToken,
      email: r.email,
      role: r.role ?? 'GUEST',
      // Expire slightly early so a request never goes out with a token about to lapse.
      expiresAt: Date.now() + Math.max(0, (r.expiresInSeconds ?? 0) - 30) * 1000
    };
    this.state.set(session);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Storage can be blocked; the session then lasts until the page reloads.
    }
  }

  private clear(): void {
    this.state.set(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to clean up if storage is unavailable.
    }
  }

  private load(): Session | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const s = JSON.parse(raw) as Session;
      return s.token && s.expiresAt > Date.now() ? s : null;
    } catch {
      return null;
    }
  }
}
