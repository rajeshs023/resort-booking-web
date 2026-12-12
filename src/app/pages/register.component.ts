import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { describeError } from '../core/errors';
import { LogoComponent } from '../ui/logo.component';
import { RoomArtComponent } from '../ui/room-art.component';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LogoComponent, RoomArtComponent],
  template: `
    <div class="auth">
      <div class="auth-brand">
        <app-room-art type="VILLA" seed="register" palette="dawn" [wide]="true" />
        <img class="cover" src="/images/auth.jpg" alt="" (error)="$any($event.target).remove()" />
        <app-logo tone="light" />
        <div style="margin-top:auto;padding-top:48px">
          <h2>Your stay is a few steps away.</h2>
          <p>An account lets you hold a room, pay securely and keep every booking in one place.</p>
        </div>
      </div>

      <div class="auth-form">
        <section class="auth-card" aria-labelledby="reg-title">
          <h1 id="reg-title">Create your account</h1>
          <p class="muted">It takes under a minute.</p>
          @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
          <form [formGroup]="form" (ngSubmit)="submit()">
            <div class="field">
              <label for="fullName">Full name</label>
              <input id="fullName" autocomplete="name" formControlName="fullName" />
            </div>
            <div class="field">
              <label for="email">Email</label>
              <input id="email" type="email" autocomplete="username" formControlName="email" />
            </div>
            <div class="field">
              <label for="password">Password</label>
              <input id="password" type="password" autocomplete="new-password" formControlName="password" />
              <div class="hint">At least 8 characters.</div>
            </div>
            <button class="btn btn-large btn-block" type="submit" [disabled]="form.invalid || busy()">{{ busy() ? 'Creating your account' : 'Create account' }}</button>
          </form>
          <p class="hint" style="margin-top:20px">Already have an account? <a routerLink="/login" [queryParams]="returnQuery()">Sign in</a></p>
        </section>
      </div>
    </div>
  `
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]]
  });

  protected returnQuery(): Record<string, string | null> {
    return { returnUrl: this.route.snapshot.queryParamMap.get('returnUrl') };
  }

  protected submit(): void {
    if (this.form.invalid) {
      return;
    }
    const { fullName, email, password } = this.form.getRawValue();
    this.busy.set(true);
    this.error.set('');
    this.auth.register(fullName, email, password).subscribe({
      next: () => {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const safe = returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/stays';
        void this.router.navigateByUrl(safe);
      },
      error: err => {
        this.busy.set(false);
        this.error.set(
          describeError(err, 'We could not create your account. Please try again.', {
            409: 'That email is already registered. Try signing in instead.',
            400: 'Please check your details. The password needs at least 8 characters.'
          })
        );
      }
    });
  }
}
