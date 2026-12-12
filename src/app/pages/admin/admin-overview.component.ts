import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { ApiService } from '../../core/api.service';
import { addDays, nightsBetween, toIso, todayIso } from '../../core/dates';
import { describeError } from '../../core/errors';
import { shortRef } from '../../core/format';
import { AdminBooking, Room } from '../../core/models';
import { roomTitle } from '../../core/room-utils';

interface Stats {
  confirmed: number;
  awaitingPayment: number;
  cancelled: number;
  revenue: number;
  occupiedTonight: number;
  activeRooms: number;
}

interface Bar {
  x: number;
  y: number;
  h: number;
  count: number;
  label: string;
  day: string;
}

const BAR_W = 34;
const STEP = 50;
const CHART_H = 150;

@Component({
  selector: 'app-admin-overview',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
    @if (loading()) { <div class="skeleton" style="height:120px;border-radius:18px"></div> }

    @if (stats(); as s) {
      <div class="stat-grid">
        <div class="stat"><div class="stat-label">Confirmed bookings</div><div class="stat-value num">{{ s.confirmed }}</div></div>
        <div class="stat"><div class="stat-label">Awaiting payment</div><div class="stat-value num">{{ s.awaitingPayment }}</div></div>
        <div class="stat"><div class="stat-label">Cancelled</div><div class="stat-value num">{{ s.cancelled }}</div></div>
        <div class="stat"><div class="stat-label">Revenue, confirmed</div><div class="stat-value num">{{ s.revenue | currency: 'INR' : 'symbol' : '1.0-0' }}</div></div>
        <div class="stat"><div class="stat-label">Occupied tonight</div><div class="stat-value num">{{ s.occupiedTonight }} <small>of {{ s.activeRooms }} rooms</small></div></div>
        <div class="stat"><div class="stat-label">Arrivals in 7 days</div><div class="stat-value num">{{ arrivals().length }}</div></div>
      </div>

      <div class="panel chart" style="margin-top:24px">
        <div class="row-between"><h3>Bookings made, last 14 days</h3><span class="muted small">{{ madeTotal() }} in total</span></div>
        <svg [attr.viewBox]="'0 0 ' + width + ' ' + (chartH + 26)" role="img" [attr.aria-label]="'Bookings made per day over the last 14 days, ' + madeTotal() + ' in total'">
          <line class="axis" x1="0" [attr.x2]="width" [attr.y1]="chartH" [attr.y2]="chartH" />
          @for (b of bars(); track b.day) {
            <g>
              <title>{{ b.day }}: {{ b.count }} booking{{ b.count === 1 ? '' : 's' }}</title>
              <rect class="bar" [attr.x]="b.x" [attr.y]="b.y" [attr.width]="barW" [attr.height]="b.h" rx="3" />
              @if (b.count > 0) { <text [attr.x]="b.x + barW / 2" [attr.y]="b.y - 6" text-anchor="middle">{{ b.count }}</text> }
              <text [attr.x]="b.x + barW / 2" [attr.y]="chartH + 18" text-anchor="middle">{{ b.label }}</text>
            </g>
          }
        </svg>
      </div>

      <div class="row-between" style="margin:32px 0 14px">
        <h2 style="font-size:1.8rem;margin:0">Upcoming arrivals</h2>
        <a class="btn btn-outline btn-small" routerLink="/admin/bookings">All bookings</a>
      </div>
      @if (arrivals().length === 0) {
        <div class="panel empty" style="padding:36px">No confirmed arrivals in the next 7 days.</div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead><tr><th>Reference</th><th>Guest</th><th>Stay</th><th>Check-in</th><th>Nights</th><th>Guests</th></tr></thead>
            <tbody>
              @for (b of arrivals(); track b.id) {
                <tr>
                  <td class="num">{{ ref(b) }}</td>
                  <td>{{ b.userEmail || 'Unknown' }}</td>
                  <td>{{ roomName(b) }}</td>
                  <td>{{ b.checkIn | date: 'EEE d MMM' }}</td>
                  <td class="num">{{ nights(b) }}</td>
                  <td class="num">{{ b.guests }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
      <p class="hint" style="margin-top:12px">Revenue counts confirmed bookings at their booked price. Refunds are handled outside the system for now.</p>
    }
  `
})
export class AdminOverviewComponent implements OnInit {
  private readonly api = inject(ApiService);

  protected readonly width = 14 * STEP - (STEP - BAR_W);
  protected readonly barW = BAR_W;
  protected readonly chartH = CHART_H;
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly stats = signal<Stats | null>(null);
  protected readonly arrivals = signal<AdminBooking[]>([]);
  protected readonly bars = signal<Bar[]>([]);
  protected readonly madeTotal = signal(0);
  private rooms = new Map<string, Room>();

  ngOnInit(): void {
    forkJoin({ bookings: this.api.allBookings(), rooms: this.api.adminRooms() }).subscribe({
      next: ({ bookings, rooms }) => {
        this.rooms = new Map(rooms.map(r => [r.id, r]));
        this.compute(bookings, rooms);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        const status = (err as { status?: number })?.status;
        this.error.set(describeError(err, 'We could not load the overview' + (status ? ` (error ${status} from the booking service)` : '') + '. Make sure the booking service is running and up to date, then reload.', { 403: 'Only administrators can open this page.' }));
      }
    });
  }

  protected ref(b: AdminBooking): string {
    return shortRef(b.id);
  }

  protected roomName(b: AdminBooking): string {
    const r = this.rooms.get(b.roomId);
    return r ? roomTitle(r) : 'Unknown';
  }

  protected nights(b: AdminBooking): number {
    return nightsBetween(b.checkIn, b.checkOut);
  }

  private compute(bookings: AdminBooking[], rooms: Room[]): void {
    const today = todayIso();
    const weekEnd = addDays(today, 7);
    const confirmed = bookings.filter(b => b.status === 'CONFIRMED');
    this.stats.set({
      confirmed: confirmed.length,
      awaitingPayment: bookings.filter(b => b.status === 'PENDING_PAYMENT').length,
      cancelled: bookings.filter(b => b.status === 'CANCELLED').length,
      revenue: confirmed.reduce((sum, b) => sum + b.totalPrice, 0),
      occupiedTonight: confirmed.filter(b => b.checkIn <= today && today < b.checkOut).length,
      activeRooms: rooms.filter(r => r.active).length
    });
    this.arrivals.set(
      confirmed.filter(b => b.checkIn >= today && b.checkIn <= weekEnd).sort((a, b) => a.checkIn.localeCompare(b.checkIn))
    );

    const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
    const counts = new Map(days.map(d => [d, 0]));
    for (const b of bookings) {
      const day = toIso(new Date(b.createdAt));
      if (counts.has(day)) {
        counts.set(day, (counts.get(day) ?? 0) + 1);
      }
    }
    const max = Math.max(1, ...counts.values());
    this.madeTotal.set([...counts.values()].reduce((a, b) => a + b, 0));
    this.bars.set(
      days.map((day, i) => {
        const count = counts.get(day) ?? 0;
        const h = count === 0 ? 2 : Math.round(((CHART_H - 24) * count) / max) + 4;
        const [, m, d] = day.split('-').map(Number);
        return { x: i * STEP, y: CHART_H - h, h, count, day, label: `${d}/${m}` };
      })
    );
  }
}
