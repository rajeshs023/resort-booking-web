import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { ApiService } from '../core/api.service';
import { nightsBetween, todayIso } from '../core/dates';
import { describeError } from '../core/errors';
import { EVENT_LABELS } from '../core/format';
import { Booking, BookingEvent, Room } from '../core/models';

@Component({
  selector: 'app-bookings',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <div class="row-between">
      <h1>My bookings</h1>
      <a class="btn btn-gold" routerLink="/rooms">Book another stay</a>
    </div>

    @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
    @if (loading()) { <p class="muted">Loading...</p> }
    @if (!loading() && bookings().length === 0 && !error()) {
      <div class="card empty">You have no bookings yet. <a routerLink="/rooms">Find a room</a>.</div>
    }

    @for (b of bookings(); track b.id) {
      <article class="card booking-card">
        <div class="booking-head">
          <div>
            <h2>{{ roomLabel(b) }}</h2>
            <div class="muted">
              {{ b.checkIn | date: 'd MMM y' }} to {{ b.checkOut | date: 'd MMM y' }}
              &middot; {{ nights(b) }} night{{ nights(b) === 1 ? '' : 's' }} &middot; {{ b.guests }} guest{{ b.guests === 1 ? '' : 's' }}
            </div>
          </div>
          <div style="text-align:right">
            <span class="chip" [class]="'chip chip-' + b.status">{{ statusLabel(b) }}</span>
            <div class="price" style="margin-top:6px">{{ b.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</div>
          </div>
        </div>

        <div class="actions">
          @if (b.status === 'PENDING_PAYMENT') {
            <a class="btn btn-gold btn-small" [routerLink]="['/pay', b.id]">Pay now</a>
          }
          @if (canCancel(b)) {
            <button class="btn btn-danger btn-small" type="button" (click)="cancel(b)" [disabled]="busyId() === b.id">
              {{ busyId() === b.id ? 'Cancelling...' : 'Cancel booking' }}
            </button>
          }
          <button class="btn btn-outline btn-small" type="button" (click)="toggle(b)" [attr.aria-expanded]="isOpen(b)">
            {{ isOpen(b) ? 'Hide timeline' : 'Show timeline' }}
          </button>
        </div>

        @if (isOpen(b)) {
          @if (timelines()[b.id]; as events) {
            <ol class="timeline">
              @for (e of events; track $index) {
                <li>
                  <strong>{{ eventLabel(e) }}</strong>
                  <div class="when">{{ e.at | date: 'd MMM y, h:mm a' }}</div>
                  @if (e.details) { <div class="muted">{{ e.details }}</div> }
                </li>
              }
            </ol>
          } @else {
            <p class="muted" style="margin-top:12px">Loading timeline...</p>
          }
        }
      </article>
    }
  `
})
export class BookingsComponent implements OnInit {
  private readonly api = inject(ApiService);

  protected readonly bookings = signal<Booking[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly busyId = signal('');
  protected readonly open = signal<Set<string>>(new Set());
  protected readonly timelines = signal<Record<string, BookingEvent[]>>({});
  private rooms = new Map<string, Room>();

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    forkJoin({ bookings: this.api.myBookings(), rooms: this.api.rooms() }).subscribe({
      next: ({ bookings, rooms }) => {
        this.rooms = new Map(rooms.map(r => [r.id, r]));
        this.bookings.set(bookings);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(describeError(err, 'Could not load your bookings.'));
      }
    });
  }

  protected roomLabel(b: Booking): string {
    const room = this.rooms.get(b.roomId);
    return room ? `Room ${room.roomNumber}` : 'Room';
  }

  protected nights(b: Booking): number {
    return nightsBetween(b.checkIn, b.checkOut);
  }

  protected statusLabel(b: Booking): string {
    return b.status === 'PENDING_PAYMENT' ? 'AWAITING PAYMENT' : b.status;
  }

  protected canCancel(b: Booking): boolean {
    return b.status !== 'CANCELLED' && b.checkIn > todayIso();
  }

  protected eventLabel(e: BookingEvent): string {
    return EVENT_LABELS[e.eventType] ?? e.eventType;
  }

  protected isOpen(b: Booking): boolean {
    return this.open().has(b.id);
  }

  protected toggle(b: Booking): void {
    const next = new Set(this.open());
    if (next.has(b.id)) {
      next.delete(b.id);
      this.open.set(next);
      return;
    }
    next.add(b.id);
    this.open.set(next);
    this.loadTimeline(b);
  }

  protected cancel(b: Booking): void {
    if (!confirm('Cancel this booking? The room will be released.')) {
      return;
    }
    this.busyId.set(b.id);
    this.error.set('');
    this.api.cancelBooking(b.id).subscribe({
      next: updated => {
        this.busyId.set('');
        this.bookings.update(list => list.map(x => (x.id === updated.id ? updated : x)));
        if (this.isOpen(b)) {
          this.loadTimeline(b);
        }
      },
      error: err => {
        this.busyId.set('');
        this.error.set(
          describeError(err, 'Could not cancel the booking.', {
            409: 'This booking can no longer be cancelled. It may already be cancelled or have started.',
            403: 'You cannot cancel this booking.'
          })
        );
      }
    });
  }

  private loadTimeline(b: Booking): void {
    this.api.bookingEvents(b.id).subscribe({
      next: events => this.timelines.update(t => ({ ...t, [b.id]: events })),
      error: err => this.error.set(describeError(err, 'Could not load the timeline.'))
    });
  }
}
