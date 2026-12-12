import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import { ApiService } from '../core/api.service';
import { Room } from '../core/models';
import { SavedService } from '../core/saved.service';
import { StayCardComponent } from '../ui/stay-card.component';

@Component({
  selector: 'app-saved',
  standalone: true,
  imports: [RouterLink, StayCardComponent],
  template: `
    <div class="container page">
      <div class="page-head">
        <div>
          <h1>Saved stays</h1>
          <p class="muted" style="margin:0">Kept on this device. Tap the heart on any stay to add it here.</p>
        </div>
      </div>

      @if (loading()) {
        <div class="stay-grid"><div><div class="skeleton" style="aspect-ratio:4/3"></div></div></div>
      } @else if (rooms().length === 0) {
        <div class="empty">
          <h2>No saved stays yet</h2>
          <p>Save the rooms you like and compare them here before you book.</p>
          <a class="btn" routerLink="/stays">Browse stays</a>
        </div>
      } @else {
        <div class="stay-grid">
          @for (r of rooms(); track r.id) { <app-stay-card [room]="r" /> }
        </div>
      }
    </div>
  `
})
export class SavedComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly saved = inject(SavedService);

  protected readonly loading = signal(true);
  private readonly all = signal<Room[]>([]);
  // Stays that are unhearted or no longer exist drop out of the list straight away.
  protected readonly rooms = computed(() => this.all().filter(r => this.saved.all().includes(r.id) && r.active));

  ngOnInit(): void {
    const ids = this.saved.all();
    if (ids.length === 0) {
      this.loading.set(false);
      return;
    }
    forkJoin(ids.map(id => this.api.room(id).pipe(catchError(() => of(null))))).subscribe(list => {
      this.all.set(list.filter((r): r is Room => r !== null));
      this.loading.set(false);
    });
  }
}
