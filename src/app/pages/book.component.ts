import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { ApiService } from '../core/api.service';
import { addDays, nightsBetween, todayIso } from '../core/dates';
import { describeError } from '../core/errors';
import { Room } from '../core/models';

@Component({
  selector: 'app-book',
  standalone: true,
  imports: [ReactiveFormsModule, CurrencyPipe, RouterLink],
  template: `
    <section class="card medium">
      <a routerLink="/rooms">&larr; Back to rooms</a>
      @if (room(); as r) {
        <h1 style="margin-top:10px">Book Room {{ r.roomNumber }}</h1>
        <p>{{ r.description }}</p>
        <p class="muted">Sleeps up to {{ r.capacity }} &middot; {{ r.pricePerNight | currency: 'INR' : 'symbol' : '1.0-0' }} per night</p>

        @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

        <form [formGroup]="form" (ngSubmit)="submit(r)">
          <div class="form-grid">
            <div class="field">
              <label for="checkIn">Check-in</label>
              <input id="checkIn" type="date" [min]="today" formControlName="checkIn" />
            </div>
            <div class="field">
              <label for="checkOut">Check-out</label>
              <input id="checkOut" type="date" [min]="minCheckOut()" formControlName="checkOut" />
            </div>
            <div class="field">
              <label for="guests">Guests</label>
              <input id="guests" type="number" min="1" [max]="r.capacity" formControlName="guests" />
            </div>
          </div>

          @if (nights() > 0) {
            <dl class="summary">
              <dt>Stay</dt><dd>{{ nights() }} night{{ nights() === 1 ? '' : 's' }}</dd>
              <dt>Total</dt><dd>{{ r.pricePerNight * nights() | currency: 'INR' : 'symbol' : '1.0-0' }}</dd>
            </dl>
          }
          @if (nights() > 30) { <div class="field-error">A stay can be at most 30 nights.</div> }

          <p class="hint">Your room is held for 15 minutes while you pay on the next step.</p>
          <button class="btn btn-gold" type="submit" [disabled]="!canSubmit(r) || busy()">
            {{ busy() ? 'Reserving...' : 'Reserve and continue to payment' }}
          </button>
        </form>
      } @else if (loadError()) {
        <div class="alert alert-error" role="alert" style="margin-top:12px">{{ loadError() }}</div>
      } @else {
        <p class="muted" style="margin-top:12px">Loading room...</p>
      }
    </section>
  `
})
export class BookComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly today = todayIso();
  protected readonly room = signal<Room | null>(null);
  protected readonly loadError = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  protected readonly form = new FormGroup({
    checkIn: new FormControl(addDays(todayIso(), 1), { nonNullable: true, validators: Validators.required }),
    checkOut: new FormControl(addDays(todayIso(), 3), { nonNullable: true, validators: Validators.required }),
    guests: new FormControl(2, { nonNullable: true, validators: [Validators.required, Validators.min(1)] })
  });

  ngOnInit(): void {
    const q = this.route.snapshot.queryParamMap;
    const checkIn = q.get('checkIn');
    const checkOut = q.get('checkOut');
    const guests = Number(q.get('guests'));
    if (checkIn && checkOut) {
      this.form.patchValue({ checkIn, checkOut });
    }
    if (guests >= 1) {
      this.form.patchValue({ guests });
    }

    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.api.room(id).subscribe({
      next: room => {
        this.room.set(room);
        if (this.form.controls.guests.value > room.capacity) {
          this.form.patchValue({ guests: room.capacity });
        }
      },
      error: err => this.loadError.set(describeError(err, 'Could not load the room.', { 404: 'That room does not exist.' }))
    });
  }

  protected nights(): number {
    const v = this.form.getRawValue();
    return nightsBetween(v.checkIn, v.checkOut);
  }

  protected minCheckOut(): string {
    return addDays(this.form.controls.checkIn.value || this.today, 1);
  }

  protected canSubmit(room: Room): boolean {
    const v = this.form.getRawValue();
    const n = this.nights();
    return this.form.valid && v.checkIn >= this.today && n >= 1 && n <= 30 && v.guests >= 1 && v.guests <= room.capacity;
  }

  protected submit(room: Room): void {
    if (!this.canSubmit(room)) {
      return;
    }
    const v = this.form.getRawValue();
    this.busy.set(true);
    this.error.set('');
    this.api.createBooking({ roomId: room.id, checkIn: v.checkIn, checkOut: v.checkOut, guests: v.guests }).subscribe({
      next: booking => void this.router.navigate(['/pay', booking.id]),
      error: err => {
        this.busy.set(false);
        this.error.set(
          describeError(err, 'Could not reserve the room.', {
            409: 'This room is already booked for those dates, or is not available. Try different dates.',
            400: 'Please check the dates and guest count.'
          })
        );
      }
    });
  }
}
