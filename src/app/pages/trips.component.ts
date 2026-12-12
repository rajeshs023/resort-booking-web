import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import { ApiService } from '../core/api.service';
import { ConfirmService } from '../core/confirm.service';
import { nightsBetween, todayIso } from '../core/dates';
import { describeError } from '../core/errors';
import { EVENT_LABELS, shortRef, statusText } from '../core/format';
import { downloadCalendar } from '../core/ics';
import { Booking, BookingEvent, Room } from '../core/models';
import { roomTitle } from '../core/room-utils';
import { ToastService } from '../core/toast.service';
import { StayMediaComponent } from '../ui/stay-media.component';
import { IconComponent } from '../ui/icon.component';

type Tab = 'upcoming' | 'past' | 'cancelled';

@Component({
  selector: 'app-trips',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, StayMediaComponent, IconComponent],
  template: `
    <div class="container container-narrow page">
      <div class="page-head">
        <h1>My trips</h1>
        <a class="btn btn-outline" routerLink="/stays">Find another stay</a>
      </div>

      <div class="tabs" role="tablist" aria-label="Trips">
        @for (t of tabs; track t.key) {
          <button type="button" role="tab" [attr.aria-selected]="tab() === t.key" (click)="tab.set(t.key)">
            {{ t.label }}<span class="count num">{{ counts()[t.key] }}</span>
          </button>
        }
      </div>

      @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

      @if (loading()) {
        @for (i of [1, 2]; track i) {
          <div class="panel trip"><div class="skeleton" style="aspect-ratio:4/3"></div><div><div class="skeleton" style="height:30px;width:50%"></div><div class="skeleton" style="height:16px;width:70%;margin-top:14px"></div></div></div>
        }
      } @else if (visible().length === 0 && !error()) {
        <div class="empty">
          @switch (tab()) {
            @case ('upcoming') { <h2>No upcoming trips</h2><p>When you book a stay it will appear here, ready to pay, view or add to your calendar.</p><a class="btn" routerLink="/stays">Browse stays</a> }
            @case ('past') { <h2>No past stays yet</h2><p>Completed stays will be listed here.</p> }
            @default { <h2>Nothing cancelled</h2><p>Cancelled and expired bookings will be listed here.</p> }
          }
        </div>
      }

      @for (b of visible(); track b.id) {
        <article class="panel trip">
          <div class="trip-media">
            @if (rooms()[b.roomId]; as r) { <app-stay-media [room]="r" /> }
          </div>
          <div>
            <div class="trip-top">
              <div>
                <h3>{{ title(b) }}</h3>
                <div class="when">{{ b.checkIn | date: 'EEE d MMM' }} to {{ b.checkOut | date: 'EEE d MMM y' }}</div>
                <div class="muted small">{{ nights(b) }} night{{ nights(b) === 1 ? '' : 's' }}, {{ b.guests }} guest{{ b.guests === 1 ? '' : 's' }}, reference {{ ref(b) }}</div>
              </div>
              <div style="text-align:right">
                <span class="badge" [class]="'badge badge-' + b.status">{{ label(b) }}</span>
                <div class="num" style="font-weight:800;font-size:1.15rem;margin-top:8px">{{ b.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</div>
              </div>
            </div>

            <div class="trip-actions">
              @if (b.status === 'PENDING_PAYMENT') { <a class="btn btn-small" [routerLink]="['/pay', b.id]">Pay now</a> }
              @if (b.status === 'CONFIRMED') {
                <button type="button" class="btn btn-outline btn-small" (click)="calendar(b)"><app-icon name="calendar" style="width:16px;height:16px" />Add to calendar</button>
              }
              <button type="button" class="btn btn-outline btn-small" (click)="toggle(b)" [attr.aria-expanded]="isOpen(b)">{{ isOpen(b) ? 'Hide history' : 'Booking history' }}</button>
              @if (canCancel(b)) {
                <button type="button" class="btn btn-danger btn-small" (click)="cancel(b)" [disabled]="busyId() === b.id">{{ busyId() === b.id ? 'Cancelling' : 'Cancel booking' }}</button>
              }
            </div>

            @if (isOpen(b)) {
              @if (timelines()[b.id]; as events) {
                <ol class="timeline">
                  @for (e of events; track $index) {
                    <li><strong>{{ eventLabel(e) }}</strong><div class="when">{{ e.at | date: 'd MMM y, h:mm a' }}</div>@if (e.details) { <div class="muted small">{{ e.details }}</div> }</li>
                  }
                </ol>
              } @else {
                <p class="muted small" style="margin-top:14px">Loading history</p>
              }
            }
          </div>
        </article>
      }
    </div>
  `
})
export class TripsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly tabs: { key: Tab; label: string }[] = [
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'past', label: 'Past' },
    { key: 'cancelled', label: 'Cancelled' }
  ];
  protected readonly tab = signal<Tab>('upcoming');
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly rooms = signal<Record<string, Room>>({});
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly busyId = signal('');
  protected readonly open = signal<Set<string>>(new Set());
  protected readonly timelines = signal<Record<string, BookingEvent[]>>({});

  private readonly today = todayIso();

  private readonly grouped = computed(() => {
    const upcoming: Booking[] = [];
    const past: Booking[] = [];
    const cancelled: Booking[] = [];
    for (const b of this.bookings()) {
      if (b.status === 'CANCELLED') {
        cancelled.push(b);
      } else if (b.checkOut < this.today) {
        past.push(b);
      } else {
        upcoming.push(b);
      }
    }
    upcoming.sort((a, b) => a.checkIn.localeCompare(b.checkIn));
    past.sort((a, b) => b.checkIn.localeCompare(a.checkIn));
    cancelled.sort((a, b) => b.checkIn.localeCompare(a.checkIn));
    return { upcoming, past, cancelled };
  });

  protected readonly counts = computed(() => ({
    upcoming: this.grouped().upcoming.length,
    past: this.grouped().past.length,
    cancelled: this.grouped().cancelled.length
  }));
  protected readonly visible = computed(() => this.grouped()[this.tab()]);

  ngOnInit(): void {
    this.api.myBookings().subscribe({
      next: bookings => {
        this.bookings.set(bookings);
        this.loadRooms(bookings);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(describeError(err, 'We could not load your trips. Please try again.'));
      }
    });
  }

  protected title(b: Booking): string {
    const r = this.rooms()[b.roomId];
    return r ? roomTitle(r) : 'Your stay';
  }

  protected ref(b: Booking): string {
    return shortRef(b.id);
  }

  protected nights(b: Booking): number {
    return nightsBetween(b.checkIn, b.checkOut);
  }

  protected label(b: Booking): string {
    const text = statusText(b.status);
    return text.charAt(0) + text.slice(1).toLowerCase();
  }

  protected eventLabel(e: BookingEvent): string {
    return EVENT_LABELS[e.eventType] ?? e.eventType;
  }

  protected canCancel(b: Booking): boolean {
    return b.status !== 'CANCELLED' && b.checkIn > this.today;
  }

  protected isOpen(b: Booking): boolean {
    return this.open().has(b.id);
  }

  protected calendar(b: Booking): void {
    downloadCalendar(b, this.rooms()[b.roomId] ?? null);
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

  protected async cancel(b: Booking): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Cancel this booking?',
      message: `${this.title(b)} will be released. If you have already paid, our team will arrange your refund.`,
      confirmLabel: 'Cancel booking',
      cancelLabel: 'Keep booking',
      danger: true
    });
    if (!ok) {
      return;
    }
    this.busyId.set(b.id);
    this.api.cancelBooking(b.id).subscribe({
      next: updated => {
        this.busyId.set('');
        this.bookings.update(list => list.map(x => (x.id === b.id ? updated : x)));
        this.toast.ok('Booking cancelled. We have emailed you the details.');
        if (this.isOpen(b)) {
          this.loadTimeline(b);
        }
      },
      error: err => {
        this.busyId.set('');
        this.toast.error(describeError(err, 'We could not cancel this booking.', { 409: 'This booking can no longer be cancelled.' }));
      }
    });
  }

  private loadTimeline(b: Booking): void {
    this.api.bookingEvents(b.id).subscribe({
      next: events => this.timelines.update(t => ({ ...t, [b.id]: events })),
      error: err => this.toast.error(describeError(err, 'We could not load the booking history.'))
    });
  }

  private loadRooms(bookings: Booking[]): void {
    const ids = [...new Set(bookings.map(b => b.roomId))];
    if (ids.length === 0) {
      return;
    }
    forkJoin(ids.map(id => this.api.room(id).pipe(catchError(() => of(null))))).subscribe(list => {
      const map: Record<string, Room> = {};
      list.forEach(r => {
        if (r) {
          map[r.id] = r;
        }
      });
      this.rooms.set(map);
    });
  }
}
