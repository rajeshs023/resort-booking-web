import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';

import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { addDays, nightsBetween, todayIso } from '../core/dates';
import { describeError } from '../core/errors';
import { ROOM_TYPES, Room } from '../core/models';

@Component({
  selector: 'app-rooms',
  standalone: true,
  imports: [ReactiveFormsModule, CurrencyPipe, RouterLink],
  template: `
    <h1>Find your room</h1>
    <p class="muted">Pick your dates to see what is free. Prices are per night.</p>

    <form class="card" [formGroup]="form" (ngSubmit)="search()">
      <div class="form-grid">
        <div>
          <label for="checkIn">Check-in</label>
          <input id="checkIn" type="date" [min]="today" formControlName="checkIn" />
        </div>
        <div>
          <label for="checkOut">Check-out</label>
          <input id="checkOut" type="date" [min]="minCheckOut()" formControlName="checkOut" />
        </div>
        <div>
          <label for="guests">Guests</label>
          <input id="guests" type="number" min="1" max="10" formControlName="guests" />
        </div>
        <div>
          <label for="type">Room type</label>
          <select id="type" formControlName="type">
            <option value="">Any</option>
            @for (t of types; track t) { <option [value]="t">{{ label(t) }}</option> }
          </select>
        </div>
        <div>
          <label for="maxPrice">Max price / night</label>
          <input id="maxPrice" type="number" min="0" step="500" placeholder="No limit" formControlName="maxPrice" />
        </div>
        <div>
          <button class="btn btn-gold" type="submit" [disabled]="loading()">
            {{ loading() ? 'Searching...' : 'Search' }}
          </button>
        </div>
      </div>
    </form>

    @if (error()) { <div class="alert alert-error" role="alert" style="margin-top:14px">{{ error() }}</div> }
    @if (datesNeedLogin()) {
      <div class="alert alert-info" style="margin-top:14px">
        <a routerLink="/login" [queryParams]="{ returnUrl: '/rooms' }">Sign in</a> to see which rooms are free for these dates.
      </div>
    }

    @if (!loading() && rooms().length === 0 && !error()) {
      <div class="empty">No rooms match your search. Try a higher price or fewer guests.</div>
    }

    <div class="room-grid">
      @for (r of rooms(); track r.id) {
        <article class="card room-card">
          <div class="room-top">
            <h2>Room {{ r.roomNumber }}</h2>
            <span class="chip chip-type">{{ label(r.type) }}</span>
          </div>
          <p>{{ r.description }}</p>
          <div class="room-meta">Sleeps up to {{ r.capacity }}</div>
          <div class="spacer"></div>
          <div class="price">{{ r.pricePerNight | currency: 'INR' : 'symbol' : '1.0-0' }} <small>/ night</small></div>
          @if (nights() > 0) {
            <div class="room-meta">{{ nights() }} night{{ nights() === 1 ? '' : 's' }} total:
              <strong>{{ r.pricePerNight * nights() | currency: 'INR' : 'symbol' : '1.0-0' }}</strong></div>
          }
          @if (isTaken(r)) {
            <span class="chip chip-bad">Booked for these dates</span>
          } @else {
            <button class="btn" type="button" (click)="book(r)">Book this room</button>
          }
        </article>
      }
    </div>
  `
})
export class RoomsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly types = ROOM_TYPES;
  protected readonly today = todayIso();
  protected readonly rooms = signal<Room[]>([]);
  protected readonly taken = signal<Set<string>>(new Set());
  protected readonly nights = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly datesNeedLogin = signal(false);

  protected readonly form = new FormGroup({
    checkIn: new FormControl('', { nonNullable: true }),
    checkOut: new FormControl('', { nonNullable: true }),
    guests: new FormControl<number | null>(2),
    type: new FormControl('', { nonNullable: true }),
    maxPrice: new FormControl<number | null>(null)
  });

  ngOnInit(): void {
    this.search();
  }

  protected label(type: string): string {
    return type.charAt(0) + type.slice(1).toLowerCase();
  }

  protected minCheckOut(): string {
    const checkIn = this.form.controls.checkIn.value;
    return checkIn ? addDays(checkIn, 1) : addDays(this.today, 1);
  }

  protected isTaken(room: Room): boolean {
    return this.taken().has(room.id);
  }

  protected search(): void {
    const v = this.form.getRawValue();
    const hasDates = !!v.checkIn && !!v.checkOut;
    this.error.set('');
    this.datesNeedLogin.set(false);

    if ((v.checkIn && !v.checkOut) || (!v.checkIn && v.checkOut)) {
      this.error.set('Choose both a check-in and a check-out date.');
      return;
    }
    if (hasDates && (v.checkIn < this.today || nightsBetween(v.checkIn, v.checkOut) < 1)) {
      this.error.set('Check-in cannot be in the past, and check-out must be after check-in.');
      return;
    }

    this.loading.set(true);
    const canCheckAvailability = hasDates && this.auth.isLoggedIn();
    this.datesNeedLogin.set(hasDates && !this.auth.isLoggedIn());

    forkJoin({
      rooms: this.api.rooms({ type: v.type, minCapacity: v.guests, maxPrice: v.maxPrice }),
      taken: canCheckAvailability ? this.api.unavailableRoomIds(v.checkIn, v.checkOut) : of<string[]>([])
    }).subscribe({
      next: ({ rooms, taken }) => {
        this.rooms.set(rooms);
        this.taken.set(new Set(taken));
        this.nights.set(hasDates ? nightsBetween(v.checkIn, v.checkOut) : 0);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(describeError(err, 'Could not load rooms.', { 400: 'Please check your search dates.' }));
      }
    });
  }

  protected book(room: Room): void {
    const v = this.form.getRawValue();
    void this.router.navigate(['/rooms', room.id, 'book'], {
      queryParams: { checkIn: v.checkIn || null, checkOut: v.checkOut || null, guests: v.guests || null }
    });
  }
}
