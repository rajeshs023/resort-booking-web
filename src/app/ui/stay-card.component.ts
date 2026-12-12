import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { SavedService } from '../core/saved.service';
import { ToastService } from '../core/toast.service';
import { Room } from '../core/models';
import { amenityIcon, amenityList, photosOf, roomTitle } from '../core/room-utils';
import { IconComponent } from './icon.component';
import { StayMediaComponent } from './stay-media.component';

@Component({
  selector: 'app-stay-card',
  standalone: true,
  imports: [CurrencyPipe, RouterLink, IconComponent, StayMediaComponent],
  template: `
    <article class="stay">
      <a class="stay-media" [class.is-taken]="taken()" [routerLink]="['/stays', room().id]" [queryParams]="query()" [attr.aria-label]="title()">
        <app-stay-media [room]="room()" [index]="slide()" />
        @if (taken()) { <span class="stay-flag">Not available for these dates</span> }
      </a>
      @if (count() > 1) {
        <button type="button" class="slide slide-prev" aria-label="Previous photo" (click)="move(-1)"><app-icon name="chevron-left" /></button>
        <button type="button" class="slide slide-next" aria-label="Next photo" (click)="move(1)"><app-icon name="chevron-right" /></button>
        <div class="dots" aria-hidden="true">@for (d of dots(); track d) { <i [class.on]="d === slide()"></i> }</div>
      }
      <button type="button" class="save" [attr.aria-pressed]="saved()" [attr.aria-label]="saved() ? 'Remove ' + title() + ' from saved' : 'Save ' + title()" (click)="toggle()">
        <app-icon [name]="saved() ? 'heart-fill' : 'heart'" />
      </button>
      <div class="stay-body">
        <div>
          <h3><a [routerLink]="['/stays', room().id]" [queryParams]="query()">{{ title() }}</a></h3>
          <p>Sleeps {{ room().capacity }}</p>
          <div class="amenity-line">
            @for (a of highlights(); track a) {
              <span><app-icon [name]="icon(a)" />{{ a }}</span>
            }
          </div>
        </div>
        <div class="stay-price">
          <strong class="num">{{ room().pricePerNight | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
          <span>per night</span>
          @if (nights() > 0) {
            <span class="num" style="display:block;margin-top:4px">{{ room().pricePerNight * nights() | currency: 'INR' : 'symbol' : '1.0-0' }} for {{ nights() }} night{{ nights() === 1 ? '' : 's' }}</span>
          }
        </div>
      </div>
    </article>
  `
})
export class StayCardComponent {
  private readonly savedStays = inject(SavedService);
  private readonly toast = inject(ToastService);

  readonly room = input.required<Room>();
  readonly nights = input(0);
  readonly taken = input(false);
  readonly checkIn = input('');
  readonly checkOut = input('');
  readonly guests = input<number | null>(null);

  protected readonly slide = signal(0);
  protected readonly count = computed(() => photosOf(this.room()).length);
  protected readonly dots = computed(() => Array.from({ length: Math.min(this.count(), 5) }, (_, i) => i));

  protected move(step: number): void {
    const n = this.count();
    this.slide.set((this.slide() + step + n) % n);
  }

  protected readonly title = computed(() => roomTitle(this.room()));
  protected readonly highlights = computed(() => amenityList(this.room()).slice(0, 3));
  protected readonly saved = computed(() => this.savedStays.all().includes(this.room().id));
  protected readonly query = computed(() => ({
    checkIn: this.checkIn() || null,
    checkOut: this.checkOut() || null,
    guests: this.guests() || null
  }));

  protected icon(name: string): string {
    return amenityIcon(name);
  }

  protected toggle(): void {
    const now = this.savedStays.toggle(this.room().id);
    this.toast.ok(now ? `${this.title()} saved.` : `${this.title()} removed from saved.`);
  }
}
