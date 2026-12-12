import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { DEMO_ADMIN, DEMO_MODE, DEV_MAILBOX_URL } from '../core/brand';
import { describeError } from '../core/errors';
import { AuthResponse } from '../core/models';
import { LogoComponent } from '../ui/logo.component';
import { RoomArtComponent } from '../ui/room-art.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LogoComponent, RoomArtComponent],
  template: `
    <div class="auth">
      <div class="auth-brand">
        <app-room-art type="VILLA" seed="auth" palette="lagoon" [wide]="true" />
        <img class="cover" src="/images/auth.jpg" alt="" (error)="$any($event.target).remove()" />
        <app-logo tone="light" />
        <div style="margin-top:auto;padding-top:48px">
          @if (role() === 'guest') {
            <h2>Welcome back to the water.</h2>
            <p>Sign in to see your trips, pay for a held room or book your next stay.</p>
          } @else {
            <h2>Run the property from one place.</h2>
            <p>Manage rooms, photos and prices, and keep an eye on every booking and arrival.</p>
          }
        </div>
      </div>

      <div class="auth-form">
        <section class="auth-card" aria-labelledby="auth-title">
          @if (step() === 'credentials') {
            <div class="role-switch" role="tablist" aria-label="Who is signing in">
              <button type="button" role="tab" [attr.aria-selected]="role() === 'guest'" (click)="setRole('guest')">Guest</button>
              <button type="button" role="tab" [attr.aria-selected]="role() === 'admin'" (click)="setRole('admin')">Admin</button>
            </div>
            <h1 id="auth-title">{{ role() === 'guest' ? 'Sign in' : 'Admin sign in' }}</h1>
            <p class="muted">{{ role() === 'guest' ? 'Use the email you booked with.' : 'For staff who manage rooms and bookings.' }}</p>
            @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
            <form [formGroup]="credentials" (ngSubmit)="signIn()">
              <div class="field">
                <label for="email">Email</label>
                <input id="email" type="email" autocomplete="username" formControlName="email" />
              </div>
              <div class="field">
                <label for="password">Password</label>
                <input id="password" type="password" autocomplete="current-password" formControlName="password" />
              </div>
              <button class="btn btn-large btn-block" type="submit" [disabled]="credentials.invalid || busy()">{{ busy() ? 'Signing in' : (role() === 'guest' ? 'Sign in' : 'Sign in to admin') }}</button>
            </form>
            @if (role() === 'guest') {
              <p class="hint" style="margin-top:20px">New to Rysen Stays? <a routerLink="/register" [queryParams]="returnQuery()">Create an account</a></p>
            }

            @if (demo) {
              <aside class="demo" aria-label="Demo guide">
                <h2>Trying the demo?</h2>
                @if (role() === 'admin') {
                  <p>An administrator account is already set up. Use it to manage rooms, photos, prices and bookings.</p>
                  <dl>
                    <div><dt>Email</dt><dd>{{ demoAdmin.email }}</dd></div>
                    <div><dt>Password</dt><dd>{{ demoAdmin.password }}</dd></div>
                  </dl>
                  <button type="button" class="btn btn-outline btn-small" (click)="fillAdmin()">Fill in these details</button>
                } @else {
                  <p>There is no shared guest login, so create your own. It takes about 30 seconds.</p>
                  <ol>
                    <li><a routerLink="/register" [queryParams]="returnQuery()">Create an account</a> with any email and a password.</li>
                    <li>Pick a stay, choose dates and reserve it. The room is held for 15 minutes.</li>
                    <li>Pay with test card <code>4242 4242 4242 4242</code>, any future date, any 3 digits.</li>
                    <li>Find the booking under My trips. You can add it to your calendar or cancel it.</li>
                  </ol>
                  @if (mailbox) { <p class="hint">Emails, including sign-in codes, arrive in the <a [href]="mailbox" target="_blank" rel="noopener">test mailbox</a>.</p> }
                }
              </aside>
            }
          } @else {
            <h1 id="auth-title">Check your email</h1>
            <p class="muted">We sent a 6-digit code to <strong>{{ email() }}</strong>. It works once and expires in 5 minutes.</p>
            @if (mailbox) {
              <p class="hint">Local test emails are in the dev mailbox at <a [href]="mailbox" target="_blank" rel="noopener">{{ mailbox }}</a>.</p>
            }
            @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
            <form [formGroup]="codeForm" (ngSubmit)="verify()">
              <div class="field">
                <label for="code">Sign-in code</label>
                <input id="code" class="code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" formControlName="code" />
              </div>
              <button class="btn btn-large btn-block" type="submit" [disabled]="codeForm.invalid || busy()">{{ busy() ? 'Checking' : 'Verify and sign in' }}</button>
              <button class="btn btn-quiet btn-block" type="button" style="margin-top:8px" (click)="backToSignIn()">Use a different account</button>
            </form>
          }
        </section>
      </div>
    </div>
  `
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly mailbox = DEV_MAILBOX_URL;
  protected readonly demo = DEMO_MODE;
  protected readonly demoAdmin = DEMO_ADMIN;
  protected readonly role = signal<'guest' | 'admin'>('guest');
  protected readonly step = signal<'credentials' | 'code'>('credentials');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly email = signal('');
  private challengeId = '';

  protected readonly credentials = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  protected readonly codeForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]]
  });

  protected setRole(r: 'guest' | 'admin'): void {
    this.role.set(r);
    this.error.set('');
    this.credentials.reset();
  }

  protected fillAdmin(): void {
    this.credentials.setValue({ email: DEMO_ADMIN.email, password: DEMO_ADMIN.password });
  }

  protected returnQuery(): Record<string, string | null> {
    return { returnUrl: this.route.snapshot.queryParamMap.get('returnUrl') };
  }

  protected signIn(): void {
    if (this.credentials.invalid) {
      return;
    }
    const { email, password } = this.credentials.getRawValue();
    this.busy.set(true);
    this.error.set('');
    this.auth.login(email, password).subscribe({
      next: r => this.afterLogin(r),
      error: err => {
        this.busy.set(false);
        this.error.set(describeError(err, 'We could not sign you in. Please try again.', { 401: 'That email and password do not match.' }));
      }
    });
  }

  protected verify(): void {
    if (this.codeForm.invalid) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.auth.verifyMfa(this.challengeId, this.codeForm.getRawValue().code).subscribe({
      next: r => this.afterLogin(r),
      error: err => {
        this.busy.set(false);
        this.error.set(
          describeError(err, 'We could not verify the code. Please try again.', {
            401: 'That code is wrong or has expired. Use a different account to start again and get a new code.'
          })
        );
      }
    });
  }

  protected backToSignIn(): void {
    this.step.set('credentials');
    this.codeForm.reset();
    this.error.set('');
    this.busy.set(false);
  }

  private afterLogin(r: AuthResponse): void {
    this.busy.set(false);
    if (r.mfaRequired && r.challengeId) {
      this.challengeId = r.challengeId;
      this.email.set(r.email);
      this.step.set('code');
      return;
    }
    if (this.role() === 'admin' && !this.auth.isAdmin()) {
      this.auth.logout();
      this.error.set('That account is not an administrator. Use the Guest tab to sign in as a guest.');
      return;
    }
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    // Only follow app-internal paths, never an arbitrary URL from the query string.
    const safe = returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : null;
    void this.router.navigateByUrl(safe ?? (this.auth.isAdmin() ? '/admin' : '/stays'));
  }
}
