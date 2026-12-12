import { Component, ElementRef, HostListener, OnDestroy, OnInit, inject, input, output, signal, viewChild } from '@angular/core';

import { IconComponent } from './icon.component';

/** Full-screen photo viewer: arrows, keyboard (← → Esc), swipe and a thumbnail strip. */
@Component({
  selector: 'app-lightbox',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="lb" role="dialog" aria-modal="true" [attr.aria-label]="title() + ' photos'" (click)="closed.emit()">
      <header class="lb-bar" (click)="$event.stopPropagation()">
        <span class="lb-count">{{ index() + 1 }} / {{ photos().length }}</span>
        <button #closeBtn type="button" class="lb-btn" aria-label="Close photos" (click)="closed.emit()"><app-icon name="x" /></button>
      </header>

      <div class="lb-stage" (click)="$event.stopPropagation()" (touchstart)="touchStart($event)" (touchend)="touchEnd($event)">
        @if (photos().length > 1) {
          <button type="button" class="lb-btn lb-prev" aria-label="Previous photo" (click)="step(-1)"><app-icon name="chevron-left" /></button>
        }
        <img [src]="photos()[index()]" [alt]="title() + ', photo ' + (index() + 1)" decoding="async" />
        @if (photos().length > 1) {
          <button type="button" class="lb-btn lb-next" aria-label="Next photo" (click)="step(1)"><app-icon name="chevron-right" /></button>
        }
      </div>

      @if (photos().length > 1) {
        <div class="lb-strip" (click)="$event.stopPropagation()">
          @for (p of photos(); track p; let i = $index) {
            <button type="button" [class.on]="i === index()" [attr.aria-label]="'Show photo ' + (i + 1)" (click)="index.set(i)"><img [src]="p" alt="" loading="lazy" /></button>
          }
        </div>
      }
    </div>
  `
})
export class LightboxComponent implements OnInit, OnDestroy {
  readonly photos = input.required<string[]>();
  readonly start = input(0);
  readonly title = input('Stay');
  readonly closed = output<void>();

  protected readonly index = signal(0);
  private readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');
  private readonly previous = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
  private touchX = 0;

  ngOnInit(): void {
    this.index.set(this.start());
    document.body.style.overflow = 'hidden';
    queueMicrotask(() => this.closeBtn()?.nativeElement.focus());
  }

  ngOnDestroy(): void {
    document.body.style.overflow = '';
    this.previous?.focus?.();
  }

  protected step(by: number): void {
    const n = this.photos().length;
    this.index.set((this.index() + by + n) % n);
  }

  @HostListener('document:keydown', ['$event'])
  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') this.closed.emit();
    else if (e.key === 'ArrowRight') this.step(1);
    else if (e.key === 'ArrowLeft') this.step(-1);
  }

  protected touchStart(e: TouchEvent): void {
    this.touchX = e.changedTouches[0].clientX;
  }

  protected touchEnd(e: TouchEvent): void {
    const dx = e.changedTouches[0].clientX - this.touchX;
    if (Math.abs(dx) > 50 && this.photos().length > 1) this.step(dx < 0 ? 1 : -1);
  }
}
