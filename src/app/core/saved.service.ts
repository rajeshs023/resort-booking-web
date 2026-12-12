import { Injectable, signal } from '@angular/core';

const KEY = 'rysen-saved-stays';

/** Stays a visitor has hearted. Kept in this browser only. */
@Injectable({ providedIn: 'root' })
export class SavedService {
  private readonly ids = signal<string[]>(this.load());
  readonly all = this.ids.asReadonly();

  has(id: string): boolean {
    return this.ids().includes(id);
  }

  toggle(id: string): boolean {
    const next = this.has(id) ? this.ids().filter(x => x !== id) : [...this.ids(), id];
    this.ids.set(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Storage can be blocked; the list then lasts until the page reloads.
    }
    return next.includes(id);
  }

  private load(): string[] {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
      return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }
}
