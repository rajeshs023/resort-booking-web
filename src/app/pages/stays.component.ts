import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, debounceTime, forkJoin, of, switchMap, tap } from 'rxjs';

import { ApiService } from '../core/api.service';
import { addDays, nightsBetween, todayIso } from '../core/dates';
import { describeError } from '../core/errors';
import { ROOM_TYPES, Room, RoomType } from '../core/models';
import { TYPE_NAMES } from '../core/room-utils';
import { IconComponent } from '../ui/icon.component';
import { StayCardComponent } from '../ui/stay-card.component';

type Sort = 'price-asc' | 'price-desc' | 'capacity';

@Component({
  selector: 'app-stays',
  standalone: true,
  imports: [ReactiveFormsModule, StayCardComponent, IconComponent],
  template: `
    <div class="filter-bar">
      <div class="container">
        <form class="filter-row" [formGroup]="form" (ngSubmit)="$event.preventDefault()" aria-label="Filter stays">
          <div class="f">
            <label for="f-in">Check-in</label>
            <input id="f-in" type="date" [min]="today" formControlName="checkIn" (change)="syncOut()" />
          </div>
          <div class="f">
            <label for="f-out">Check-out</label>
            <input id="f-out" type="date" [min]="minOut()" formControlName="checkOut" />
          </div>
          <div class="f" style="min-width:110px">
            <label for="f-guests">Guests</label>
            <select id="f-guests" formControlName="guests">
              @for (n of guestOptions; track n) { <option [value]="n">{{ n }}</option> }
            </select>
          </div>
          <div class="f">
            <label for="f-price">Price per night</label>
            <select id="f-price" formControlName="maxPrice">
              <option value="">Any price</option>
              @for (p of priceCaps; track p) { <option [value]="p">Up to {{ p.toLocaleString('en-IN') }}</option> }
            </select>
          </div>
          <div class="f">
            <label for="f-sort">Sort by</label>
            <select id="f-sort" formControlName="sort">
              <option value="price-asc">Price, low to high</option>
              <option value="price-desc">Price, high to low</option>
              <option value="capacity">Most space</option>
            </select>
          </div>
        </form>
        <div class="cats" role="group" aria-label="Room type">
          <button type="button" class="cat" [attr.aria-pressed]="type() === ''" (click)="setType('')"><app-icon name="grid" /><span>All stays</span></button>
          @for (t of types; track t) {
            <button type="button" class="cat" [attr.aria-pressed]="type() === t" (click)="setType(t)"><app-icon [name]="catIcon[t]" /><span>{{ names[t] }}</span></button>
          }
        </div>
      </div>
    </div>

    <div class="container page" style="padding-top:32px">
      <div class="page-head">
        <div>
          <h1>Stays</h1>
          <p class="muted" style="margin:0">{{ summary() }}</p>
        </div>
      </div>

      @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

      @if (loading() && rooms().length === 0) {
        <div class="stay-grid" aria-busy="true" aria-label="Loading stays">
          @for (i of skeletons; track i) {
            <div><div class="skeleton" style="aspect-ratio:4/3"></div><div class="skeleton" style="height:18px;width:60%;margin-top:16px"></div><div class="skeleton" style="height:14px;width:35%;margin-top:10px"></div></div>
          }
        </div>
      } @else if (ordered().length === 0 && !error()) {
        <div class="empty">
          <h2>No stays match these filters</h2>
          <p>Try a higher price limit, fewer guests or a different room type.</p>
          <button type="button" class="btn" (click)="reset()">Clear filters</button>
        </div>
      } @else {
        <div class="stay-grid">
          @for (r of ordered(); track r.id) {
            <app-stay-card [room]="r" [nights]="nights()" [taken]="taken().has(r.id)" [checkIn]="form.controls.checkIn.value"
                           [checkOut]="form.controls.checkOut.value" [guests]="form.controls.guests.value" />
          }
        </div>
      }
    </div>
  `
})
export class StaysComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly types = ROOM_TYPES;
  protected readonly catIcon: Record<string, string> = { STANDARD: 'leaf', DELUXE: 'waves', SUITE: 'sofa', VILLA: 'pool' };
  protected readonly names = TYPE_NAMES;
  protected readonly today = todayIso();
  protected readonly guestOptions = [1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly priceCaps = [4000, 6000, 10000, 20000];
  protected readonly skeletons = [1, 2, 3, 4, 5, 6];

  protected readonly rooms = signal<Room[]>([]);
  protected readonly taken = signal<Set<string>>(new Set());
  protected readonly nights = signal(0);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly type = signal<RoomType | ''>('');
  private readonly sort = signal<Sort>('price-asc');

  protected readonly form = new FormGroup({
    checkIn: new FormControl('', { nonNullable: true }),
    checkOut: new FormControl('', { nonNullable: true }),
    guests: new FormControl(2, { nonNullable: true }),
    maxPrice: new FormControl('', { nonNullable: true }),
    sort: new FormControl<Sort>('price-asc', { nonNullable: true })
  });

  protected readonly ordered = computed(() => {
    const sort = this.sort();
    const list = [...this.rooms()].sort((a, b) =>
      sort === 'price-desc' ? b.pricePerNight - a.pricePerNight : sort === 'capacity' ? b.capacity - a.capacity : a.pricePerNight - b.pricePerNight
    );
    // Rooms that are free for the chosen dates come first.
    return [...list.filter(r => !this.taken().has(r.id)), ...list.filter(r => this.taken().has(r.id))];
  });

  protected readonly summary = computed(() => {
    const total = this.rooms().length;
    if (this.loading() && total === 0) {
      return 'Finding stays...';
    }
    const n = this.nights();
    if (n > 0) {
      const free = this.ordered().filter(r => !this.taken().has(r.id)).length;
      return `${free} of ${total} available for ${n} night${n === 1 ? '' : 's'}`;
    }
    return `${total} stay${total === 1 ? '' : 's'}. Add dates to see what is available.`;
  });

  ngOnInit(): void {
    const q = this.route.snapshot.queryParamMap;
    const type = q.get('type') as RoomType | null;
    this.type.set(type && ROOM_TYPES.includes(type) ? type : '');
    this.form.patchValue({
      checkIn: q.get('checkIn') ?? '',
      checkOut: q.get('checkOut') ?? '',
      guests: Number(q.get('guests')) >= 1 ? Number(q.get('guests')) : 2,
      maxPrice: q.get('maxPrice') ?? ''
    });

    this.form.valueChanges
      .pipe(
        tap(() => this.sort.set(this.form.controls.sort.value)),
        debounceTime(250),
        tap(() => this.loading.set(true)),
        switchMap(() => this.fetch()),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(result => this.apply(result));

    this.fetch().subscribe(result => this.apply(result));

    // A search made from the header while this page is open changes the address; follow it.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(q => {
      const next = q.get('type') as RoomType | null;
      const type: RoomType | '' = next && ROOM_TYPES.includes(next) ? next : '';
      const now = this.form.getRawValue();
      const incoming = {
        checkIn: q.get('checkIn') ?? '',
        checkOut: q.get('checkOut') ?? '',
        guests: Number(q.get('guests')) >= 1 ? Number(q.get('guests')) : 2,
        maxPrice: q.get('maxPrice') ?? ''
      };
      const same = type === this.type() && incoming.checkIn === now.checkIn && incoming.checkOut === now.checkOut
        && incoming.guests === now.guests && incoming.maxPrice === now.maxPrice;
      if (!same) {
        this.type.set(type);
        this.form.patchValue(incoming);
      }
    });
  }

  protected minOut(): string {
    return addDays(this.form.controls.checkIn.value || this.today, 1);
  }

  protected syncOut(): void {
    const { checkIn, checkOut } = this.form.getRawValue();
    if (checkIn && checkOut && nightsBetween(checkIn, checkOut) < 1) {
      this.form.patchValue({ checkOut: addDays(checkIn, 1) });
    }
  }

  protected setType(t: RoomType | ''): void {
    this.type.set(t);
    this.loading.set(true);
    this.fetch().subscribe(result => this.apply(result));
  }

  protected reset(): void {
    this.type.set('');
    this.form.patchValue({ maxPrice: '', guests: 1 });
  }

  private fetch() {
    const v = this.form.getRawValue();
    const hasDates = !!v.checkIn && !!v.checkOut && v.checkIn >= this.today && nightsBetween(v.checkIn, v.checkOut) >= 1;
    this.error.set('');
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: {
        type: this.type() || null,
        checkIn: hasDates ? v.checkIn : null,
        checkOut: hasDates ? v.checkOut : null,
        guests: v.guests,
        maxPrice: v.maxPrice || null
      }
    });
    return forkJoin({
      rooms: this.api.rooms({ type: this.type(), minCapacity: v.guests, maxPrice: v.maxPrice ? Number(v.maxPrice) : null }),
      // Availability is a nice-to-have. If it cannot be loaded the rooms are still shown.
      taken: hasDates ? this.api.unavailableRoomIds(v.checkIn, v.checkOut).pipe(catchError(() => of<string[]>([]))) : of<string[]>([])
    }).pipe(
      catchError(err => {
        this.error.set(describeError(err, 'We could not load stays. Please try again.'));
        return of({ rooms: [] as Room[], taken: [] as string[], failed: true });
      }),
      switchMap(r => of({ ...r, hasDates }))
    );
  }

  private apply(result: { rooms: Room[]; taken: string[]; hasDates: boolean }): void {
    const v = this.form.getRawValue();
    this.rooms.set(result.rooms);
    this.taken.set(new Set(result.taken));
    this.nights.set(result.hasDates ? nightsBetween(v.checkIn, v.checkOut) : 0);
    this.loading.set(false);
  }
}
