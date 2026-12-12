import { Injectable, signal } from '@angular/core';

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  danger: boolean;
  resolve: (ok: boolean) => void;
}

/** A confirmation dialog that returns a promise, used in place of window.confirm. */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly request = signal<ConfirmRequest | null>(null);

  ask(opts: { title: string; message: string; confirmLabel: string; cancelLabel?: string; danger?: boolean }): Promise<boolean> {
    return new Promise(resolve => {
      this.request.set({
        title: opts.title,
        message: opts.message,
        confirmLabel: opts.confirmLabel,
        cancelLabel: opts.cancelLabel ?? 'Keep it',
        danger: opts.danger ?? false,
        resolve
      });
    });
  }

  answer(ok: boolean): void {
    const r = this.request();
    this.request.set(null);
    r?.resolve(ok);
  }
}
