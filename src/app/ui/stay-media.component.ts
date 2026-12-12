import { Component, computed, input } from '@angular/core';

import { Room } from '../core/models';
import { photosOf, roomTitle } from '../core/room-utils';
import { Palette, RoomArtComponent } from './room-art.component';

const VARIANTS: Palette[] = ['dusk', 'lagoon', 'dawn', 'mint'];

/** One of a room's photos, or generated artwork when it has none. `index` picks which. */
@Component({
  selector: 'app-stay-media',
  standalone: true,
  imports: [RoomArtComponent],
  template: `
    @if (src(); as url) {
      <img [src]="url" [alt]="title()" loading="lazy" decoding="async" />
    } @else {
      <app-room-art [type]="room().type" [seed]="room().roomNumber + index()" [palette]="index() === 0 ? null : variant()" [wide]="wide()" />
    }
  `,
  styles: [':host { display: block; width: 100%; height: 100%; } img { width: 100%; height: 100%; object-fit: cover; }']
})
export class StayMediaComponent {
  readonly room = input.required<Room>();
  readonly index = input(0);
  readonly wide = input(false);

  protected readonly photos = computed(() => photosOf(this.room()));
  protected readonly src = computed(() => this.photos()[this.index()] ?? null);
  protected readonly variant = computed(() => VARIANTS[this.index() % VARIANTS.length]);
  protected title(): string {
    return roomTitle(this.room());
  }
}
