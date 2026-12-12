import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { AuthService } from '../core/auth.service';
import { describeError } from '../core/errors';

@Component({
  selector: 'app-security',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <section class="card medium">
      <h1>Account security</h1>
      <h2>Two-factor sign-in</h2>
      <p>
        When two-factor sign-in is on, we email a 6-digit code every time you sign in, so a stolen password alone
        is not enough to get into your account.
      </p>

      @if (message()) { <div class="alert alert-ok" role="status">{{ message() }}</div> }
      @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

      <form [formGroup]="form">
        <div class="field">
          <label for="password">Confirm with your password</label>
          <input id="password" type="password" autocomplete="current-password" formControlName="password" />
          <div class="hint">Required to change this setting.</div>
        </div>
        <div class="actions">
          <button class="btn" type="button" [disabled]="form.invalid || busy()" (click)="change(true)">Turn on</button>
          <button class="btn btn-outline" type="button" [disabled]="form.invalid || busy()" (click)="change(false)">Turn off</button>
        </div>
      </form>
    </section>
  `
})
export class SecurityComponent {
  private readonly auth = inject(AuthService);

  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    password: new FormControl('', { nonNullable: true, validators: Validators.required })
  });

  protected change(enabled: boolean): void {
    this.busy.set(true);
    this.message.set('');
    this.error.set('');
    this.auth.setMfa(enabled, this.form.getRawValue().password).subscribe({
      next: r => {
        this.busy.set(false);
        this.form.reset();
        this.message.set(r.mfaEnabled ? 'Two-factor sign-in is now ON.' : 'Two-factor sign-in is now OFF.');
      },
      error: err => {
        this.busy.set(false);
        this.error.set(describeError(err, 'Could not change the setting.', { 401: 'That password is not correct.' }));
      }
    });
  }
}
