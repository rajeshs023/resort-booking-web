import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';

import { ApiService } from '../../core/api.service';
import { ConfirmService } from '../../core/confirm.service';
import { nightsBetween, todayIso } from '../../core/dates';
import { describeError } from '../../core/errors';
import { EVENT_LABELS, shortRef, statusText } from '../../core/format';
import { AdminBooking, BookingEvent, Room } from '../../core/models';
import { roomTitle } from '../../core/room-utils';
import { ToastService } from '../../core/toast.service';

const PAGE_SIZE = 12;

@Component({
  selector: 'app-admin-bookings',
  standalone: true,
  imports: [CurrencyPipe, DatePipe],
  template: `
    <div class="filters">
      <div>
        <label for="q">Search</label>
        <input id="q" type="search" placeholder="Guest email, room number or reference" [value]="query()" (input)="setQuery($any($event.target).value)" />
      </div>
      <div>
        <label for="status">Status</label>
        <select id="status" [value]="status()" (change)="setStatus($any($event.target).value)">
          <option value="">All</option>
          <option value="PENDING_PAYMENT">Awaiting payment</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>
    </div>

    @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
    @if (loading()) { <div class="skeleton" style="height:240px;border-radius:18px"></div> }
    @if (!loading() && filtered().length === 0 && !error()) { <div class="panel empty">No bookings match.</div> }

    @if (paged().length > 0) {
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Reference</th><th>Guest</th><th>Stay</th><th>Dates</th><th>Guests</th><th>Total</th><th>Status</th><th>Booked</th><th><span class="sr-only">Actions</span></th></tr>
          </thead>
          <tbody>
            @for (b of paged(); track b.id) {
              <tr>
                <td class="num">{{ ref(b) }}</td>
                <td>{{ b.userEmail || 'Unknown' }}</td>
                <td>{{ roomName(b) }}</td>
                <td>{{ b.checkIn | date: 'd MMM' }} to {{ b.checkOut | date: 'd MMM y' }} <span class="muted">({{ nights(b) }}n)</span></td>
                <td class="num">{{ b.guests }}</td>
                <td class="num">{{ b.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</td>
                <td><span class="badge" [class]="'badge badge-' + b.status">{{ label(b) }}</span></td>
                <td>{{ b.createdAt | date: 'd MMM, h:mm a' }}</td>
                <td class="row-actions">
                  <button class="btn btn-outline btn-small" type="button" (click)="toggle(b)" [attr.aria-expanded]="isOpen(b)">{{ isOpen(b) ? 'Hide' : 'History' }}</button>
                  @if (canCancel(b)) {
                    <button class="btn btn-danger btn-small" type="button" (click)="cancel(b)" [disabled]="busyId() === b.id">{{ busyId() === b.id ? 'Cancelling' : 'Cancel' }}</button>
                  }
                </td>
              </tr>
              @if (isOpen(b)) {
                <tr class="detail-row">
                  <td colspan="9">
                    @if (timelines()[b.id]; as events) {
                      <ol class="timeline">
                        @for (e of events; track $index) {
                          <li><strong>{{ eventLabel(e) }}</strong><div class="when">{{ e.at | date: 'd MMM y, h:mm a' }}</div>@if (e.details) { <div class="muted small">{{ e.details }}</div> }</li>
                        }
                      </ol>
                    } @else { <span class="muted">Loading history</span> }
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>

      <div class="row-between" style="margin-top:14px">
        <span class="muted">{{ filtered().length }} booking{{ filtered().length === 1 ? '' : 's' }}</span>
        <div style="display:flex;gap:8px;align-items:center">
          <button class="btn btn-outline btn-small" type="button" (click)="go(-1)" [disabled]="page() === 0">Previous</button>
          <span class="muted small">Page {{ page() + 1 }} of {{ totalPages() }}</span>
          <button class="btn btn-outline btn-small" type="button" (click)="go(1)" [disabled]="page() + 1 >= totalPages()">Next</button>
        </div>
      </div>
    }
  `
})
export class AdminBookingsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly bookings = signal<AdminBooking[]>([]);
  protected readonly rooms = signal<Map<string, Room>>(new Map());
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly busyId = signal('');
  protected readonly status = signal('');
  protected readonly query = signal('');
  protected readonly page = signal(0);
  protected readonly open = signal<Set<string>>(new Set());
  protected readonly timelines = signal<Record<string, BookingEvent[]>>({});

  protected readonly filtered = computed(() => {
    const status = this.status();
    const q = this.query().trim().toLowerCase();
    return this.bookings().filter(b => {
      if (status && b.status !== status) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        (b.userEmail ?? '').toLowerCase().includes(q) ||
        shortRef(b.id).toLowerCase().includes(q) ||
        this.roomName(b).toLowerCase().includes(q)
      );
    });
  });

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));
  protected readonly paged = computed(() => {
    const start = this.page() * PAGE_SIZE;
    return this.filtered().slice(start, start + PAGE_SIZE);
  });

  ngOnInit(): void {
    forkJoin({ bookings: this.api.allBookings(), rooms: this.api.adminRooms() }).subscribe({
      next: ({ bookings, rooms }) => {
        this.rooms.set(new Map(rooms.map(r => [r.id, r])));
        this.bookings.set(bookings);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(describeError(err, 'We could not load bookings.', { 403: 'Only administrators can open this page.' }));
      }
    });
  }

  protected setQuery(value: string): void {
    this.query.set(value);
    this.page.set(0);
  }

  protected setStatus(value: string): void {
    this.status.set(value);
    this.page.set(0);
  }

  protected go(step: number): void {
    this.page.update(p => Math.min(Math.max(0, p + step), this.totalPages() - 1));
  }

  protected ref(b: AdminBooking): string {
    return shortRef(b.id);
  }

  protected roomName(b: AdminBooking): string {
    const r = this.rooms().get(b.roomId);
    return r ? roomTitle(r) : 'Unknown';
  }

  protected nights(b: AdminBooking): number {
    return nightsBetween(b.checkIn, b.checkOut);
  }

  protected label(b: AdminBooking): string {
    const t = statusText(b.status);
    return t.charAt(0) + t.slice(1).toLowerCase();
  }

  protected eventLabel(e: BookingEvent): string {
    return EVENT_LABELS[e.eventType] ?? e.eventType;
  }

  /** Same rule the server applies: a stay that has started can no longer be cancelled. */
  protected canCancel(b: AdminBooking): boolean {
    return b.status !== 'CANCELLED' && b.checkIn > todayIso();
  }

  protected isOpen(b: AdminBooking): boolean {
    return this.open().has(b.id);
  }

  protected toggle(b: AdminBooking): void {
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

  protected async cancel(b: AdminBooking): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Cancel booking ${shortRef(b.id)}?`,
      message: `${b.userEmail || 'The guest'} will be emailed and the room released. Any refund must be arranged separately.`,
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
        this.bookings.update(list => list.map(x => (x.id === b.id ? { ...x, status: updated.status } : x)));
        this.toast.ok(`Booking ${shortRef(b.id)} cancelled. The guest has been emailed.`);
        if (this.isOpen(b)) {
          this.loadTimeline(b);
        }
      },
      error: err => {
        this.busyId.set('');
        this.toast.error(describeError(err, 'We could not cancel this booking.', { 409: 'This booking can no longer be cancelled. It has started or is already cancelled.' }));
      }
    });
  }

  private loadTimeline(b: AdminBooking): void {
    this.api.bookingEvents(b.id).subscribe({
      next: events => this.timelines.update(t => ({ ...t, [b.id]: events })),
      error: err => this.toast.error(describeError(err, 'We could not load the booking history.'))
    });
  }
}
