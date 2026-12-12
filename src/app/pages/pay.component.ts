import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { ApiService } from '../core/api.service';
import { describeError } from '../core/errors';
import { Booking, HOLD_MINUTES } from '../core/models';

type Phase = 'loading' | 'ready' | 'confirmed' | 'processing' | 'unavailable' | 'error';

@Component({
  selector: 'app-pay',
  standalone: true,
  imports: [ReactiveFormsModule, CurrencyPipe, DatePipe, RouterLink],
  template: `
    <section class="card medium">
      <h1>Payment</h1>

      @switch (phase()) {
        @case ('loading') { <p class="muted">Loading your booking...</p> }
        @case ('error') { <div class="alert alert-error" role="alert">{{ message() }}</div> }
        @case ('unavailable') {
          <div class="alert alert-info">{{ message() }}</div>
          <a class="btn btn-outline" routerLink="/bookings">Go to my bookings</a>
        }
        @case ('confirmed') {
          <div class="alert alert-ok" role="status">Payment received and your booking is confirmed.</div>
          <p>A confirmation email is on its way. You can follow every step on the booking timeline.</p>
          <a class="btn" routerLink="/bookings">View my bookings</a>
        }
        @case ('processing') {
          <div class="alert alert-info" role="status">
            Payment received. Confirmation is taking a little longer than usual. Check My bookings in a moment.
          </div>
          <a class="btn" routerLink="/bookings">View my bookings</a>
        }
        @case ('ready') {
          @if (booking(); as b) {
            <dl class="summary">
              <dt>Stay</dt><dd>{{ b.checkIn | date: 'd MMM y' }} to {{ b.checkOut | date: 'd MMM y' }}</dd>
              <dt>Guests</dt><dd>{{ b.guests }}</dd>
              <dt>Amount due</dt><dd>{{ b.totalPrice | currency: 'INR' : 'symbol' : '1.2-2' }}</dd>
              <dt>Room held for</dt><dd><span class="countdown" aria-live="off">{{ remaining() }}</span></dd>
            </dl>
          }

          <div class="alert alert-info">
            Test mode: no real money moves. Use a test card below.
            <div class="test-cards">
              <button class="btn btn-outline btn-small" type="button" (click)="fill('4242 4242 4242 4242')">Success card</button>
              <button class="btn btn-outline btn-small" type="button" (click)="fill('4000 0000 0000 0002')">Declined card</button>
              <button class="btn btn-outline btn-small" type="button" (click)="fill('4000 0000 0000 9995')">Insufficient funds</button>
            </div>
          </div>

          @if (message()) { <div class="alert alert-error" role="alert">{{ message() }}</div> }

          <form [formGroup]="form" (ngSubmit)="pay()">
            <div class="field">
              <label for="card">Card number</label>
              <input id="card" inputmode="numeric" autocomplete="off" placeholder="4242 4242 4242 4242"
                     formControlName="cardNumber" (input)="format()" />
            </div>
            <button class="btn btn-gold" type="submit" [disabled]="form.invalid || busy() || expired()">
              {{ busy() ? 'Processing...' : 'Pay now' }}
            </button>
          </form>
          @if (expired()) {
            <p class="field-error">The hold has run out. The room may be released, so book again from the rooms page.</p>
          }
        }
      }
    </section>
  `
})
export class PayComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly phase = signal<Phase>('loading');
  protected readonly message = signal('');
  protected readonly booking = signal<Booking | null>(null);
  protected readonly remaining = signal('');
  protected readonly expired = signal(false);
  protected readonly busy = signal(false);

  protected readonly form = new FormGroup({
    cardNumber: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^[0-9 ]{12,23}$/)]
    })
  });

  private deadline = 0;
  private timer: ReturnType<typeof setInterval> | undefined;
  private bookingId = '';

  ngOnInit(): void {
    this.bookingId = this.route.snapshot.paramMap.get('bookingId') ?? '';
    this.api.booking(this.bookingId).subscribe({
      next: b => this.onLoaded(b),
      error: err => {
        this.phase.set('error');
        this.message.set(
          describeError(err, 'Could not load the booking.', {
            404: 'That booking does not exist.',
            403: 'That booking belongs to another account.'
          })
        );
      }
    });
  }

  ngOnDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  protected fill(card: string): void {
    this.form.controls.cardNumber.setValue(card);
  }

  /** Shows the card number in groups of four as the user types. */
  protected format(): void {
    const control = this.form.controls.cardNumber;
    const digits = control.value.replace(/\D/g, '').slice(0, 19);
    control.setValue(digits.replace(/(.{4})/g, '$1 ').trim(), { emitEvent: false });
  }

  protected pay(): void {
    if (this.form.invalid || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.message.set('');
    this.api.pay(this.bookingId, this.form.getRawValue().cardNumber).subscribe({
      next: payment => {
        if (payment.status === 'SUCCEEDED') {
          void this.waitForConfirmation();
        } else {
          this.busy.set(false);
          this.message.set(`${payment.failureReason ?? 'Payment failed'}. Your room is still held, so you can try another card.`);
        }
      },
      error: err => {
        this.busy.set(false);
        this.message.set(
          describeError(err, 'Payment could not be processed.', {
            409: 'This booking can no longer be paid. It may already be paid or cancelled.',
            400: 'Please enter a valid card number.',
            403: 'You cannot pay for this booking.'
          })
        );
      }
    });
  }

  private onLoaded(b: Booking): void {
    this.booking.set(b);
    if (b.status !== 'PENDING_PAYMENT') {
      this.phase.set('unavailable');
      this.message.set(
        b.status === 'CONFIRMED' ? 'This booking is already paid and confirmed.' : 'This booking was cancelled or expired.'
      );
      return;
    }
    // The hold runs for 15 minutes from when the booking was created, which the timeline records.
    this.api.bookingEvents(b.id).subscribe({
      next: events => {
        const created = events.find(e => e.eventType === 'BOOKING_CREATED');
        this.startCountdown(created ? new Date(created.at).getTime() : Date.now());
        this.phase.set('ready');
      },
      error: () => {
        this.startCountdown(Date.now());
        this.phase.set('ready');
      }
    });
  }

  private startCountdown(createdAt: number): void {
    this.deadline = createdAt + HOLD_MINUTES * 60_000;
    const tick = (): void => {
      const left = Math.max(0, this.deadline - Date.now());
      const m = Math.floor(left / 60_000);
      const s = Math.floor((left % 60_000) / 1000);
      this.remaining.set(`${m}:${String(s).padStart(2, '0')}`);
      this.expired.set(left === 0);
    };
    tick();
    this.timer = setInterval(tick, 1000);
  }

  /** The payment event reaches the booking service through the message broker, so poll briefly. */
  private async waitForConfirmation(): Promise<void> {
    for (let attempt = 0; attempt < 15; attempt++) {
      try {
        const b = await firstValueFrom(this.api.booking(this.bookingId));
        if (b.status === 'CONFIRMED') {
          this.busy.set(false);
          this.phase.set('confirmed');
          return;
        }
      } catch {
        // A failed poll is not fatal; try again.
      }
      await new Promise(resolve => setTimeout(resolve, 1500));
    }
    this.busy.set(false);
    this.phase.set('processing');
  }
}
