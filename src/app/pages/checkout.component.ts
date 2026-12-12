import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, of } from 'rxjs';

import { ApiService } from '../core/api.service';
import { PAYMENT_SANDBOX } from '../core/brand';
import { nightsBetween } from '../core/dates';
import { describeError } from '../core/errors';
import { shortRef } from '../core/format';
import { downloadCalendar } from '../core/ics';
import { Booking, HOLD_MINUTES, Room } from '../core/models';
import { roomTitle } from '../core/room-utils';
import { IconComponent } from '../ui/icon.component';
import { StayMediaComponent } from '../ui/stay-media.component';

type Phase = 'loading' | 'ready' | 'confirmed' | 'processing' | 'unavailable' | 'error';

const RING = 2 * Math.PI * 19;

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [ReactiveFormsModule, CurrencyPipe, DatePipe, RouterLink, IconComponent, StayMediaComponent],
  template: `
    <div class="container page" style="padding-top:36px">
      @if (phase() !== 'error' && phase() !== 'unavailable') {
        <ol class="stepper" style="list-style:none;padding:0" aria-label="Booking progress">
          <li class="step step-done"><i><app-icon name="check" /></i>Your stay</li>
          <li class="step-line" aria-hidden="true"></li>
          <li class="step" [class.step-now]="phase() !== 'confirmed' && phase() !== 'processing'" [class.step-done]="phase() === 'confirmed' || phase() === 'processing'">
            <i>@if (phase() === 'confirmed' || phase() === 'processing') { <app-icon name="check" /> } @else { 2 }</i>Payment
          </li>
          <li class="step-line" aria-hidden="true"></li>
          <li class="step" [class.step-now]="phase() === 'confirmed' || phase() === 'processing'"><i>3</i>Confirmation</li>
        </ol>
      }

      @switch (phase()) {
        @case ('loading') {
          <div class="checkout">
            <div class="panel"><div class="skeleton" style="height:28px;width:50%"></div><div class="skeleton" style="height:48px;margin-top:24px"></div></div>
            <div class="panel"><div class="skeleton" style="aspect-ratio:16/9"></div></div>
          </div>
        }
        @case ('error') {
          <div class="empty"><h2>We could not open this booking</h2><p>{{ message() }}</p><a class="btn" routerLink="/trips">Go to my trips</a></div>
        }
        @case ('unavailable') {
          <div class="empty"><h2>This booking cannot be paid</h2><p>{{ message() }}</p><a class="btn" routerLink="/trips">Go to my trips</a></div>
        }
        @case ('processing') {
          <div class="success">
            <div class="tick"><app-icon name="check" /></div>
            <h1>Payment received</h1>
            <p class="lede" style="margin-inline:auto">Your confirmation is taking a little longer than usual. It will appear in My trips shortly, and we will email you.</p>
            <div class="actions"><a class="btn" routerLink="/trips">View my trips</a></div>
          </div>
        }
        @case ('confirmed') {
          <div class="success">
            <div class="tick"><app-icon name="check" /></div>
            <h1>You are booked</h1>
            <p class="lede" style="margin-inline:auto">We have sent your confirmation by email. Keep your reference handy at check-in.</p>
            <span class="ref num">{{ ref() }}</span>
            @if (booking(); as b) {
              <div class="panel">
                <h3>{{ title() }}</h3>
                <p class="muted" style="margin:0">{{ b.checkIn | date: 'EEE d MMM' }} to {{ b.checkOut | date: 'EEE d MMM y' }}, {{ nights() }} night{{ nights() === 1 ? '' : 's' }}, {{ b.guests }} guest{{ b.guests === 1 ? '' : 's' }}</p>
              </div>
            }
            <div class="actions">
              <button type="button" class="btn" (click)="addToCalendar()"><app-icon name="calendar" style="width:18px;height:18px" />Add to calendar</button>
              <a class="btn btn-outline" routerLink="/trips">View my trips</a>
            </div>
          </div>
        }
        @case ('ready') {
          @if (booking(); as b) {
            <div class="checkout">
              <section aria-labelledby="pay-title">
                <h1 id="pay-title">Pay for your stay</h1>
                <p class="muted">Your room is held while you pay. Nothing is charged until you press Pay.</p>

                @if (sandbox) {
                  <div class="sandbox">
                    <p><strong>Sandbox payments.</strong> No real money moves. Pick a test card to fill the field.</p>
                    <div class="row">
                      <button type="button" class="btn btn-outline btn-small" (click)="fill('4242 4242 4242 4242')">Approved card</button>
                      <button type="button" class="btn btn-outline btn-small" (click)="fill('4000 0000 0000 0002')">Declined card</button>
                      <button type="button" class="btn btn-outline btn-small" (click)="fill('4000 0000 0000 9995')">Insufficient funds</button>
                    </div>
                  </div>
                }

                @if (message()) { <div class="alert alert-error" role="alert">{{ message() }}</div> }

                <form class="panel" [formGroup]="form" (ngSubmit)="pay()">
                  <div class="field" style="margin-bottom:20px">
                    <label for="card">Card number</label>
                    <div class="card-input">
                      <input id="card" inputmode="numeric" autocomplete="cc-number" placeholder="1234 5678 9012 3456" formControlName="cardNumber" (input)="format()" />
                      <app-icon name="card" />
                    </div>
                  </div>
                  <button class="btn btn-large btn-block" type="submit" [disabled]="form.invalid || busy() || expired()">
                    <app-icon name="lock" style="width:18px;height:18px" />{{ busy() ? 'Processing payment' : 'Pay ' + (b.totalPrice | currency: 'INR' : 'symbol' : '1.0-0') }}
                  </button>
                  @if (expired()) { <p class="field-error">The hold has run out and the room may have been released. Start again from the stay page.</p> }
                  <div class="secure-note"><app-icon name="shield" />Only the last four digits of your card are kept.</div>
                </form>
              </section>

              <aside class="sticky-panel" aria-label="Order summary">
                <div class="panel panel-lift">
                  @if (room(); as r) { <div class="summary-media"><app-stay-media [room]="r" /></div> }
                  <h3 style="font-size:1.2rem">{{ title() }}</h3>
                  <p class="muted" style="margin:0">{{ b.checkIn | date: 'EEE d MMM' }} to {{ b.checkOut | date: 'EEE d MMM y' }}</p>
                  <p class="muted">{{ b.guests }} guest{{ b.guests === 1 ? '' : 's' }}</p>
                  <div class="breakdown num">
                    @if (room(); as r) {
                      <div><span>{{ r.pricePerNight | currency: 'INR' : 'symbol' : '1.0-0' }} &times; {{ nights() }} night{{ nights() === 1 ? '' : 's' }}</span><span>{{ b.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
                    }
                    <div class="total"><span>Total due</span><span>{{ b.totalPrice | currency: 'INR' : 'symbol' : '1.2-2' }}</span></div>
                  </div>
                  <div class="hold" [class.low]="low()">
                    <svg viewBox="0 0 44 44" aria-hidden="true">
                      <circle class="ring-track" cx="22" cy="22" r="19" fill="none" stroke-width="3" />
                      <circle class="ring-fill" cx="22" cy="22" r="19" fill="none" stroke-width="3" stroke-linecap="round" transform="rotate(-90 22 22)"
                              [attr.stroke-dasharray]="ring" [attr.stroke-dashoffset]="offset()" />
                    </svg>
                    <div><span class="muted small">Room held for</span><strong aria-live="off">{{ remaining() }}</strong></div>
                  </div>
                </div>
              </aside>
            </div>
          }
        }
      }
    </div>
  `
})
export class CheckoutComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly sandbox = PAYMENT_SANDBOX;
  protected readonly ring = RING;
  protected readonly phase = signal<Phase>('loading');
  protected readonly message = signal('');
  protected readonly booking = signal<Booking | null>(null);
  protected readonly room = signal<Room | null>(null);
  protected readonly remaining = signal('');
  protected readonly left = signal(HOLD_MINUTES * 60_000);
  protected readonly expired = signal(false);
  protected readonly busy = signal(false);

  protected readonly form = new FormGroup({
    cardNumber: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^[0-9 ]{12,23}$/)] })
  });

  protected readonly title = computed(() => (this.room() ? roomTitle(this.room()!) : 'Your stay'));
  protected readonly ref = computed(() => (this.booking() ? shortRef(this.booking()!.id) : ''));
  protected readonly nights = computed(() => (this.booking() ? nightsBetween(this.booking()!.checkIn, this.booking()!.checkOut) : 0));
  protected readonly low = computed(() => this.left() < 120_000);
  protected readonly offset = computed(() => RING * (1 - this.left() / (HOLD_MINUTES * 60_000)));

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
          describeError(err, 'Please try again in a moment.', {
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

  /** Shows the card number in groups of four as it is typed. */
  protected format(): void {
    const control = this.form.controls.cardNumber;
    const digits = control.value.replace(/\D/g, '').slice(0, 19);
    control.setValue(digits.replace(/(.{4})/g, '$1 ').trim(), { emitEvent: false });
  }

  protected addToCalendar(): void {
    const b = this.booking();
    if (b) {
      downloadCalendar(b, this.room());
    }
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
          this.message.set(`${payment.failureReason ?? 'The payment failed'}. Your room is still held, so you can try another card.`);
        }
      },
      error: err => {
        this.busy.set(false);
        this.message.set(
          describeError(err, 'We could not process the payment. Please try again.', {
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
    this.api.room(b.roomId).pipe(catchError(() => of(null))).subscribe(r => this.room.set(r));
    if (b.status !== 'PENDING_PAYMENT') {
      this.phase.set('unavailable');
      this.message.set(b.status === 'CONFIRMED' ? 'This booking is already paid and confirmed.' : 'This booking was cancelled or its hold expired.');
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
      this.left.set(left);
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
          this.booking.set(b);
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
