import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { AuthService } from '../core/auth.service';
import { describeError } from '../core/errors';
import { ToastService } from '../core/toast.service';
import { IconComponent } from '../ui/icon.component';

@Component({
  selector: 'app-account',
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <div class="container container-narrow page">
      <div class="page-head"><h1>Account and security</h1></div>

      <div class="stack" style="max-width:640px">
        <section class="panel">
          <h3>Signed in as</h3>
          <p style="margin:0;font-weight:650">{{ auth.session()?.email }}</p>
          <p class="muted small" style="margin:4px 0 0">{{ auth.isAdmin() ? 'Administrator account' : 'Guest account' }}</p>
        </section>

        <section class="panel" aria-labelledby="mfa-title">
          <div style="display:flex;gap:14px;align-items:flex-start">
            <app-icon name="shield" style="width:28px;height:28px;color:var(--mint-deep);flex:none;margin-top:2px" />
            <div style="flex:1">
              <h3 id="mfa-title">Two-step sign-in</h3>
              <p class="muted">When this is on, we email a 6-digit code every time you sign in. A stolen password alone is then not enough to get into your account.</p>

              @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

              <form [formGroup]="form">
                <div class="field">
                  <label for="password">Confirm with your password</label>
                  <input id="password" type="password" autocomplete="current-password" formControlName="password" />
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button class="btn" type="button" [disabled]="form.invalid || busy()" (click)="change(true)">Turn on</button>
                  <button class="btn btn-outline" type="button" [disabled]="form.invalid || busy()" (click)="change(false)">Turn off</button>
                </div>
              </form>
            </div>
          </div>
        </section>
      </div>
    </div>
  `
})
export class AccountComponent {
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    password: new FormControl('', { nonNullable: true, validators: Validators.required })
  });

  protected change(enabled: boolean): void {
    this.busy.set(true);
    this.error.set('');
    this.auth.setMfa(enabled, this.form.getRawValue().password).subscribe({
      next: r => {
        this.busy.set(false);
        this.form.reset();
        this.toast.ok(r.mfaEnabled ? 'Two-step sign-in is on.' : 'Two-step sign-in is off.');
      },
      error: err => {
        this.busy.set(false);
        this.error.set(describeError(err, 'We could not change this setting. Please try again.', { 401: 'That password is not correct.' }));
      }
    });
  }
}
