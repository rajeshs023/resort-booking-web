import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';

import { ConfirmService } from '../core/confirm.service';
import { ToastService } from '../core/toast.service';
import { IconComponent } from './icon.component';

/** Hosts the toasts and the confirmation dialog. Rendered once, in the app shell. */
@Component({
  selector: 'app-overlays',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="toasts" aria-live="polite" role="status">
      @for (t of toasts.toasts(); track t.id) {
        <div class="toast" [class.toast-error]="t.kind === 'error'">
          <app-icon [name]="t.kind === 'ok' ? 'check' : 'x'" />
          <span>{{ t.text }}</span>
        </div>
      }
    </div>

    @if (confirm.request(); as r) {
      <div class="dialog-backdrop" (click)="confirm.answer(false)" (keydown.escape)="confirm.answer(false)">
        <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" aria-describedby="dlg-text" (click)="$event.stopPropagation()">
          <h2 id="dlg-title">{{ r.title }}</h2>
          <p id="dlg-text" class="muted">{{ r.message }}</p>
          <div class="actions">
            <button #cancel type="button" class="btn btn-outline" (click)="confirm.answer(false)">{{ r.cancelLabel }}</button>
            <button type="button" class="btn" [class.btn-danger]="r.danger" (click)="confirm.answer(true)">{{ r.confirmLabel }}</button>
          </div>
        </div>
      </div>
    }
  `
})
export class OverlaysComponent {
  protected readonly toasts = inject(ToastService);
  protected readonly confirm = inject(ConfirmService);
  private readonly cancel = viewChild<ElementRef<HTMLButtonElement>>('cancel');

  constructor() {
    // Put keyboard focus on the safe choice when the dialog opens.
    effect(() => {
      const el = this.cancel();
      if (el) {
        setTimeout(() => el.nativeElement.focus());
      }
    });
  }
}
