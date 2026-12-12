import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { ApiService } from '../core/api.service';
import { addDays, nightsBetween, todayIso } from '../core/dates';
import { Room, RoomType } from '../core/models';
import { TYPE_BLURBS, TYPE_NAMES } from '../core/room-utils';
import { IconComponent } from '../ui/icon.component';
import { RoomArtComponent } from '../ui/room-art.component';
import { StayCardComponent } from '../ui/stay-card.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent, RoomArtComponent, StayCardComponent],
  template: `
    <section class="container hero2" aria-labelledby="hero-title">
     <div class="hero hero-card">
      <div class="hero-art"><app-room-art type="VILLA" seed="hero" palette="dusk" [wide]="true" /><img class="cover" src="/images/hero.jpg" alt="" (error)="$any($event.target).remove()" /></div>
      <div class="container">
        <div class="hero-in">
          <h1 id="hero-title" class="display">Wake up to<br />the sea.</h1>
          <p class="lede">Rooms, suites and private beachfront villas, booked directly with us.</p>

          <form class="search-panel" [formGroup]="form" (ngSubmit)="search()" role="search" aria-label="Search stays">
            <div class="cell">
              <label for="h-in">Check-in</label>
              <input id="h-in" type="date" [min]="today" formControlName="checkIn" (change)="syncOut()" />
            </div>
            <div class="cell">
              <label for="h-out">Check-out</label>
              <input id="h-out" type="date" [min]="minOut()" formControlName="checkOut" />
            </div>
            <div class="cell">
              <label for="h-guests">Guests</label>
              <select id="h-guests" formControlName="guests">
                @for (n of guestOptions; track n) { <option [value]="n">{{ n }} guest{{ n === 1 ? '' : 's' }}</option> }
              </select>
            </div>
            <button class="btn btn-mint btn-large" type="submit">
              <app-icon name="search" style="width:20px;height:20px" />Search stays
            </button>
          </form>
          @if (error()) { <p class="field-error" role="alert" style="color:#ffb4b8;margin-top:12px">{{ error() }}</p> }
        </div>
      </div>
     </div>
    </section>

    <section class="container browse" aria-labelledby="types-title">
      <div class="cats" role="group" aria-label="Stay type">
        <button type="button" class="cat" [attr.aria-pressed]="type() === ''" (click)="type.set('')"><app-icon name="grid" /><span>All stays</span></button>
        @for (t of tiles; track t) {
          <button type="button" class="cat" [attr.aria-pressed]="type() === t" (click)="type.set(t)">
            <app-icon [name]="catIcon[t]" /><span>{{ names[t] }}</span>
          </button>
        }
      </div>
      <div class="section-head">
        <h2 id="types-title">{{ heading() }}</h2>
        @if (blurb()) { <p class="lede">{{ blurb() }}</p> }
      </div>
      <div class="stay-grid">
        @for (r of shown(); track r.id) { <app-stay-card [room]="r" /> }
      </div>
      <p class="more"><a class="btn btn-outline" routerLink="/stays" [queryParams]="type() ? { type: type() } : {}">Show all stays</a></p>
    </section>

    <section class="section-tight container" aria-labelledby="inc-title">
      <h2 id="inc-title" class="sr-only">What every booking includes</h2>
      <div class="includes">
        <div>
          <app-icon name="clock" />
          <h3>Held while you pay</h3>
          <p>Your room is reserved for 15 minutes while you complete payment, so nobody books it from under you.</p>
        </div>
        <div>
          <app-icon name="mail" />
          <h3>Confirmed by email</h3>
          <p>Your confirmation arrives the moment payment goes through, with your booking reference.</p>
        </div>
        <div>
          <app-icon name="calendar" />
          <h3>Managed by you</h3>
          <p>See every booking, add it to your calendar or cancel before check-in from My trips.</p>
        </div>
      </div>
    </section>
  `
})
export class HomeComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  protected readonly type = signal<RoomType | ''>('');
  protected readonly heading = computed(() => { const t = this.type(); return t ? TYPE_NAMES[t] : 'Stays by the sea'; });
  protected readonly blurb = computed(() => { const t = this.type(); return t ? TYPE_BLURBS[t] : ''; });
  protected readonly catIcon: Record<RoomType, string> = { STANDARD: 'leaf', DELUXE: 'waves', SUITE: 'sofa', VILLA: 'pool' };
  protected readonly shown = computed(() => this.rooms().filter(r => !this.type() || r.type === this.type()).slice(0, 8));
  protected readonly tiles: RoomType[] = ['VILLA', 'SUITE', 'DELUXE', 'STANDARD'];
  protected readonly names = TYPE_NAMES;
  protected readonly blurbs = TYPE_BLURBS;
  protected readonly today = todayIso();
  protected readonly guestOptions = [1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly rooms = signal<Room[]>([]);
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    checkIn: new FormControl('', { nonNullable: true }),
    checkOut: new FormControl('', { nonNullable: true }),
    guests: new FormControl(2, { nonNullable: true })
  });

  private readonly prices = computed(() => {
    const map = new Map<RoomType, number>();
    for (const r of this.rooms()) {
      map.set(r.type, Math.min(map.get(r.type) ?? Infinity, r.pricePerNight));
    }
    return map;
  });

  ngOnInit(): void {
    this.api.rooms().subscribe({ next: rooms => this.rooms.set(rooms), error: () => this.rooms.set([]) });
  }

  protected fromPrice(type: RoomType): number | null {
    return this.prices().get(type) ?? null;
  }

  protected minOut(): string {
    return addDays(this.form.controls.checkIn.value || this.today, 1);
  }

  /** Moves check-out forward when it would fall on or before the new check-in. */
  protected syncOut(): void {
    const { checkIn, checkOut } = this.form.getRawValue();
    if (checkIn && checkOut && nightsBetween(checkIn, checkOut) < 1) {
      this.form.patchValue({ checkOut: addDays(checkIn, 1) });
    }
  }

  protected search(): void {
    const { checkIn, checkOut, guests } = this.form.getRawValue();
    this.error.set('');
    if (!!checkIn !== !!checkOut) {
      this.error.set('Choose both a check-in and a check-out date.');
      return;
    }
    if (checkIn && (checkIn < this.today || nightsBetween(checkIn, checkOut) < 1)) {
      this.error.set('Check-in cannot be in the past, and check-out must be after check-in.');
      return;
    }
    void this.router.navigate(['/stays'], {
      queryParams: { checkIn: checkIn || null, checkOut: checkOut || null, guests }
    });
  }
}
