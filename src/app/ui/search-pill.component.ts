import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { addDays, todayIso } from '../core/dates';
import { ROOM_TYPES, RoomType } from '../core/models';
import { TYPE_NAMES } from '../core/room-utils';
import { IconComponent } from './icon.component';

/**
 * The search in the header. It opens a small panel (type of stay, dates, guests) and sends the
 * choices to the Stays page. When you are already looking at search results, the pill shows what
 * is currently applied, so it always matches the list below it.
 */
@Component({
  selector: 'app-search-pill',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="sp">
      <button type="button" class="search-pill" [attr.aria-expanded]="open()" aria-haspopup="dialog" (click)="toggle()">
        <span [class.faint]="!applied().type">{{ whereLabel() }}</span><i></i>
        <span [class.faint]="!applied().checkIn">{{ whenLabel() }}</span><i></i>
        <span [class.faint]="!applied().guests">{{ whoLabel() }}</span>
        <b><app-icon name="search" /></b>
      </button>

      @if (open()) {
        <div class="sp-panel" role="dialog" aria-label="Search stays">
          <div class="sp-group">
            <span class="sp-label" id="sp-where">Type of stay</span>
            <div class="sp-chips" role="group" aria-labelledby="sp-where">
              <button type="button" class="sp-chip" [attr.aria-pressed]="type() === ''" (click)="type.set('')">Anywhere</button>
              @for (t of types; track t) {
                <button type="button" class="sp-chip" [attr.aria-pressed]="type() === t" (click)="type.set(t)">{{ names[t] }}</button>
              }
            </div>
          </div>

          <div class="sp-group sp-row">
            <div>
              <label class="sp-label" for="sp-in">Check-in</label>
              <input id="sp-in" type="date" [min]="today" [value]="checkIn()" (change)="onCheckIn($any($event.target).value)" />
            </div>
            <div>
              <label class="sp-label" for="sp-out">Check-out</label>
              <input id="sp-out" type="date" [min]="minOut()" [value]="checkOut()" (change)="checkOut.set($any($event.target).value)" />
            </div>
          </div>

          <div class="sp-group sp-guests">
            <div>
              <span class="sp-label" style="margin:0">Guests</span>
              <span class="hint" style="margin:0">Only stays that fit everyone are shown.</span>
            </div>
            <div class="sp-step" role="group" aria-label="Number of guests">
              <button type="button" (click)="step(-1)" [disabled]="guests() <= 1" aria-label="Fewer guests">&minus;</button>
              <output aria-live="polite">{{ guests() }}</output>
              <button type="button" (click)="step(1)" [disabled]="guests() >= 8" aria-label="More guests">+</button>
            </div>
          </div>

          <div class="sp-actions">
            <button type="button" class="btn btn-quiet" (click)="clear()">Clear</button>
            <button type="button" class="btn" (click)="search()"><app-icon name="search" /> Search stays</button>
          </div>
        </div>
      }
    </div>
  `
})
export class SearchPillComponent {
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly types = ROOM_TYPES;
  protected readonly names = TYPE_NAMES;
  protected readonly today = todayIso();

  protected readonly open = signal(false);
  protected readonly type = signal<RoomType | ''>('');
  protected readonly checkIn = signal('');
  protected readonly checkOut = signal('');
  protected readonly guests = signal(2);

  /** What the page behind the pill is currently showing, read from the address bar. */
  protected readonly applied = signal(this.read());

  constructor() {
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => {
      this.applied.set(this.read());
      this.open.set(false);
    });
  }

  protected whereLabel(): string {
    const t = this.applied().type;
    return t ? TYPE_NAMES[t] : 'Anywhere';
  }

  protected whenLabel(): string {
    const a = this.applied();
    return a.checkIn && a.checkOut ? `${short(a.checkIn)} to ${short(a.checkOut)}` : 'Any week';
  }

  protected whoLabel(): string {
    const g = this.applied().guests;
    return g ? `${g} guest${g === 1 ? '' : 's'}` : 'Add guests';
  }

  protected minOut(): string {
    return addDays(this.checkIn() || this.today, 1);
  }

  protected toggle(): void {
    if (!this.open()) {
      const a = this.applied();
      this.type.set(a.type);
      this.checkIn.set(a.checkIn);
      this.checkOut.set(a.checkOut);
      this.guests.set(a.guests || 2);
    }
    this.open.update(v => !v);
  }

  protected onCheckIn(value: string): void {
    this.checkIn.set(value);
    if (value && (!this.checkOut() || this.checkOut() <= value)) {
      this.checkOut.set(addDays(value, 1));
    }
  }

  protected step(by: number): void {
    this.guests.update(g => Math.min(8, Math.max(1, g + by)));
  }

  protected clear(): void {
    this.type.set('');
    this.checkIn.set('');
    this.checkOut.set('');
    this.guests.set(2);
  }

  protected search(): void {
    const hasDates = !!this.checkIn() && this.checkIn() >= this.today;
    const checkIn = hasDates ? this.checkIn() : null;
    const checkOut = hasDates ? (this.checkOut() > this.checkIn() ? this.checkOut() : addDays(this.checkIn(), 1)) : null;
    this.open.set(false);
    void this.router.navigate(['/stays'], {
      queryParams: { type: this.type() || null, checkIn, checkOut, guests: this.guests() }
    });
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.open.set(false);
  }

  private read(): { type: RoomType | ''; checkIn: string; checkOut: string; guests: number } {
    const q = this.router.parseUrl(this.router.url);
    const onStays = q.root.children['primary']?.segments[0]?.path === 'stays';
    if (!onStays) {
      return { type: '', checkIn: '', checkOut: '', guests: 0 };
    }
    const p = q.queryParams;
    const type = ROOM_TYPES.includes(p['type']) ? (p['type'] as RoomType) : '';
    return { type, checkIn: p['checkIn'] ?? '', checkOut: p['checkOut'] ?? '', guests: Number(p['guests']) >= 1 ? Number(p['guests']) : 0 };
  }
}

function short(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
