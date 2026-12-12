import { CurrencyPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { catchError, debounceTime, of, switchMap } from 'rxjs';

import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { addDays, nightsBetween, todayIso } from '../core/dates';
import { describeError } from '../core/errors';
import { Room } from '../core/models';
import { SavedService } from '../core/saved.service';
import { amenityIcon, amenityList, photosOf, roomTitle } from '../core/room-utils';
import { IconComponent } from '../ui/icon.component';
import { LightboxComponent } from '../ui/lightbox.component';
import { StayMediaComponent } from '../ui/stay-media.component';

const MAX_NIGHTS = 30;

@Component({
  selector: 'app-stay-detail',
  standalone: true,
  imports: [ReactiveFormsModule, CurrencyPipe, RouterLink, IconComponent, StayMediaComponent, LightboxComponent],
  template: `
    <div class="container page" style="padding-top:28px">
      <a class="crumb" routerLink="/stays" [queryParams]="backQuery()"><app-icon name="chevron-left" style="width:18px;height:18px" />All stays</a>

      @if (room(); as r) {
        @if (photoCount() > 1) {
          <div class="mosaic" [attr.data-n]="slots().length">
            @for (i of slots(); track i) {
              <button type="button" class="m" [class.m-main]="i === 0" [attr.aria-label]="'Open photo ' + (i + 1) + ' of ' + photoCount()" (click)="openPhotos(i)"><app-stay-media [room]="r" [index]="i" /></button>
            }
            <button type="button" class="show-all" (click)="openPhotos(0)"><app-icon name="grid" />Show all {{ photoCount() }} photos</button>
          </div>
        } @else if (photoCount() === 1) {
          <button type="button" class="detail-banner has-photos" aria-label="Open photo" (click)="openPhotos(0)"><app-stay-media [room]="r" [wide]="true" /></button>
        } @else {
          <div class="detail-banner"><app-stay-media [room]="r" [wide]="true" /></div>
        }

        @if (viewer() !== null) {
          <app-lightbox [photos]="photos()" [start]="viewer()!" [title]="title()" (closed)="viewer.set(null)" />
        }

        <div class="detail-layout">
          <div>
            <div class="row-between" style="align-items:flex-start">
              <h1>{{ title() }}</h1>
              <button type="button" class="btn btn-outline btn-small" [attr.aria-pressed]="saved()" (click)="toggleSaved()">
                <app-icon [name]="saved() ? 'heart-fill' : 'heart'" style="width:18px;height:18px" />{{ saved() ? 'Saved' : 'Save' }}
              </button>
            </div>
            <div class="facts">
              <span><app-icon name="users" />Sleeps {{ r.capacity }}</span>
              @if (!r.active) { <span class="badge badge-bad">No longer available</span> }
            </div>
            @if (r.description) { <p class="lede" style="max-width:60ch;color:var(--text)">{{ r.description }}</p> }

            @if (amenities().length > 0) {
              <hr class="rule" />
              <h2 style="font-size:1.8rem">What this stay offers</h2>
              <ul class="amenities">
                @for (a of amenities(); track a) { <li><app-icon [name]="icon(a)" />{{ a }}</li> }
              </ul>
            }

            <hr class="rule" />
            <h2 style="font-size:1.8rem">Good to know</h2>
            <ul class="good-to-know">
              <li>Your room is held for 15 minutes while you complete payment.</li>
              <li>Your confirmation and booking reference arrive by email.</li>
              <li>Cancel before check-in from My trips. Stays can be up to {{ maxNights }} nights.</li>
            </ul>
          </div>

          <aside class="sticky-panel" aria-label="Reserve this stay">
            <form class="panel panel-lift" [formGroup]="form" (ngSubmit)="reserve(r)">
              <div class="price-line">
                <strong class="num">{{ r.pricePerNight | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                <span class="muted">per night</span>
              </div>

              <div class="date-grid">
                <div class="cell">
                  <label for="d-in">Check-in</label>
                  <input id="d-in" type="date" [min]="today" formControlName="checkIn" (change)="syncOut()" />
                </div>
                <div class="cell">
                  <label for="d-out">Check-out</label>
                  <input id="d-out" type="date" [min]="minOut()" formControlName="checkOut" />
                </div>
                <div class="cell span">
                  <label for="d-guests">Guests</label>
                  <select id="d-guests" formControlName="guests">
                    @for (n of guestOptions(); track n) { <option [value]="n">{{ n }} guest{{ n === 1 ? '' : 's' }}</option> }
                  </select>
                </div>
              </div>

              @if (nights() > 0) {
                @if (checking()) {
                  <div class="avail">Checking availability</div>
                } @else if (taken()) {
                  <div class="avail avail-no" role="status">Not available for these dates</div>
                } @else {
                  <div class="avail avail-yes" role="status">Available for these dates</div>
                }
              }

              @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
              @if (dateProblem(); as p) { <p class="field-error">{{ p }}</p> }

              <button class="btn btn-large btn-block" type="submit" [disabled]="!canReserve() || busy()">
                {{ busy() ? 'Reserving...' : auth.isLoggedIn() ? 'Reserve' : 'Sign in to reserve' }}
              </button>
              <p class="hint" style="text-align:center">You will not be charged yet.</p>

              @if (nights() > 0) {
                <div class="breakdown num">
                  <div><span>{{ r.pricePerNight | currency: 'INR' : 'symbol' : '1.0-0' }} &times; {{ nights() }} night{{ nights() === 1 ? '' : 's' }}</span><span>{{ total() | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
                  <div class="total"><span>Total</span><span>{{ total() | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
                </div>
              }
            </form>
          </aside>
        </div>
      } @else if (loadError()) {
        <div class="empty">
          <h2>We could not find that stay</h2>
          <p>{{ loadError() }}</p>
          <a class="btn" routerLink="/stays">Browse all stays</a>
        </div>
      } @else {
        <div class="skeleton" style="aspect-ratio:21/8;min-height:260px"></div>
        <div class="skeleton" style="height:40px;width:40%;margin-top:32px"></div>
      }
    </div>
  `
})
export class StayDetailComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly savedStays = inject(SavedService);
  private readonly pageTitle = inject(Title);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly slots = computed(() => { const r = this.room(); return r ? photosOf(r).slice(0, 5).map((_, i) => i) : []; });
  protected readonly viewer = signal<number | null>(null);
  protected readonly photos = computed(() => { const r = this.room(); return r ? photosOf(r) : []; });
  protected openPhotos(i: number): void { this.viewer.set(i); }
  protected readonly photoCount = computed(() => { const r = this.room(); return r ? photosOf(r).length : 0; });
  protected readonly maxNights = MAX_NIGHTS;
  protected readonly today = todayIso();
  protected readonly room = signal<Room | null>(null);
  protected readonly loadError = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly checking = signal(false);
  protected readonly taken = signal(false);
  protected readonly nights = signal(0);

  protected readonly form = new FormGroup({
    checkIn: new FormControl('', { nonNullable: true }),
    checkOut: new FormControl('', { nonNullable: true }),
    guests: new FormControl(2, { nonNullable: true })
  });

  protected readonly title = computed(() => (this.room() ? roomTitle(this.room()!) : ''));
  protected readonly amenities = computed(() => (this.room() ? amenityList(this.room()!) : []));
  protected readonly saved = computed(() => !!this.room() && this.savedStays.all().includes(this.room()!.id));
  protected readonly guestOptions = computed(() => Array.from({ length: this.room()?.capacity ?? 2 }, (_, i) => i + 1));
  protected readonly total = computed(() => (this.room() ? this.room()!.pricePerNight * this.nights() : 0));

  private id = '';

  ngOnInit(): void {
    const q = this.route.snapshot.queryParamMap;
    this.form.patchValue({ checkIn: q.get('checkIn') ?? '', checkOut: q.get('checkOut') ?? '' });
    const guests = Number(q.get('guests'));
    this.id = this.route.snapshot.paramMap.get('id') ?? '';

    this.api.room(this.id).subscribe({
      next: room => {
        this.room.set(room);
        this.pageTitle.setTitle(`${roomTitle(room)} | Rysen Stays`);
        this.form.patchValue({ guests: guests >= 1 ? Math.min(guests, room.capacity) : Math.min(2, room.capacity) });
        this.nights.set(this.validNights());
      },
      error: err => this.loadError.set(describeError(err, 'We could not load this stay.', { 404: 'This stay does not exist or has been removed.' }))
    });

    this.form.valueChanges
      .pipe(
        debounceTime(250),
        switchMap(() => {
          const n = this.validNights();
          this.nights.set(n);
          this.error.set('');
          const v = this.form.getRawValue();
          if (n < 1) {
            this.taken.set(false);
            return of<string[] | null>(null);
          }
          this.checking.set(true);
          return this.api.unavailableRoomIds(v.checkIn, v.checkOut).pipe(catchError(() => of<string[] | null>(null)));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(ids => {
        this.checking.set(false);
        this.taken.set(!!ids && ids.includes(this.id));
      });

    if (this.validNights() > 0) {
      const v = this.form.getRawValue();
      this.checking.set(true);
      this.api.unavailableRoomIds(v.checkIn, v.checkOut).pipe(catchError(() => of<string[] | null>(null))).subscribe(ids => {
        this.checking.set(false);
        this.taken.set(!!ids && ids.includes(this.id));
      });
    }
  }

  protected icon(name: string): string {
    return amenityIcon(name);
  }

  protected backQuery(): Record<string, string | null> {
    const v = this.form.getRawValue();
    return { checkIn: v.checkIn || null, checkOut: v.checkOut || null, guests: String(v.guests) };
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

  protected toggleSaved(): void {
    const r = this.room();
    if (r) {
      this.savedStays.toggle(r.id);
    }
  }

  protected dateProblem(): string {
    const v = this.form.getRawValue();
    if (v.checkIn && v.checkIn < this.today) {
      return 'Check-in cannot be in the past.';
    }
    if (v.checkIn && v.checkOut && nightsBetween(v.checkIn, v.checkOut) < 1) {
      return 'Check-out must be after check-in.';
    }
    if (this.nights() > MAX_NIGHTS) {
      return `A stay can be at most ${MAX_NIGHTS} nights.`;
    }
    return '';
  }

  protected canReserve(): boolean {
    const r = this.room();
    return !!r && r.active && this.nights() >= 1 && !this.dateProblem() && !this.taken() && !this.checking();
  }

  protected reserve(room: Room): void {
    if (!this.canReserve()) {
      return;
    }
    const v = this.form.getRawValue();
    if (!this.auth.isLoggedIn()) {
      const returnUrl = `/stays/${room.id}?checkIn=${v.checkIn}&checkOut=${v.checkOut}&guests=${v.guests}`;
      void this.router.navigate(['/login'], { queryParams: { returnUrl } });
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.api.createBooking({ roomId: room.id, checkIn: v.checkIn, checkOut: v.checkOut, guests: Number(v.guests) }).subscribe({
      next: booking => void this.router.navigate(['/pay', booking.id]),
      error: err => {
        this.busy.set(false);
        this.error.set(
          describeError(err, 'We could not reserve this stay. Please try again.', {
            409: 'Someone just booked this stay for these dates. Try different dates.',
            400: 'Please check your dates and guest count.'
          })
        );
      }
    });
  }

  private validNights(): number {
    const v = this.form.getRawValue();
    return v.checkIn && v.checkOut ? Math.max(0, nightsBetween(v.checkIn, v.checkOut)) : 0;
  }
}
