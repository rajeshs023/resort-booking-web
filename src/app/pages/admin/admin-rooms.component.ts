import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, firstValueFrom } from 'rxjs';

import { ApiService } from '../../core/api.service';
import { ConfirmService } from '../../core/confirm.service';
import { describeError } from '../../core/errors';
import { ROOM_TYPES, Room } from '../../core/models';
import { TYPE_NAMES, photosOf, roomTitle } from '../../core/room-utils';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../ui/icon.component';
import { StayMediaComponent } from '../../ui/stay-media.component';

@Component({
  selector: 'app-admin-rooms',
  standalone: true,
  imports: [CurrencyPipe, ReactiveFormsModule, StayMediaComponent, IconComponent],
  template: `
    <div class="row-between" style="margin-bottom:16px">
      <h2 style="font-size:1.8rem;margin:0">Rooms</h2>
      @if (!showForm()) { <button class="btn" type="button" (click)="startAdd()">Add a room</button> }
    </div>

    @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

    @if (showForm()) {
      <form class="panel" [formGroup]="form" (ngSubmit)="save()" style="margin-bottom:24px">
        <h3 style="font-size:1.2rem">{{ editingId() ? 'Edit room' : 'Add a room' }}</h3>
        <div class="form-grid">
          <div class="field">
            <label for="roomNumber">Room number</label>
            <input id="roomNumber" formControlName="roomNumber" maxlength="20" />
            @if (touched('roomNumber') && form.controls.roomNumber.invalid) { <div class="field-error">Enter a room number of up to 20 characters.</div> }
          </div>
          <div class="field">
            <label for="type">Type</label>
            <select id="type" formControlName="type">
              @for (t of types; track t) { <option [value]="t">{{ names[t] }}</option> }
            </select>
          </div>
          <div class="field">
            <label for="capacity">Maximum guests</label>
            <input id="capacity" type="number" min="1" formControlName="capacity" />
            @if (touched('capacity') && form.controls.capacity.invalid) { <div class="field-error">At least 1 guest.</div> }
          </div>
          <div class="field">
            <label for="price">Price per night (INR)</label>
            <input id="price" type="number" min="1" step="0.01" formControlName="pricePerNight" />
            @if (touched('pricePerNight') && form.controls.pricePerNight.invalid) { <div class="field-error">Enter a price above 0.</div> }
          </div>
        </div>
        <div class="field">
          <label for="description">Description</label>
          <input id="description" formControlName="description" maxlength="500" />
        </div>
        <div class="field">
          <label for="amenities">Amenities</label>
          <input id="amenities" formControlName="amenities" maxlength="500" placeholder="Wi-Fi, Air conditioning, Sea view, Balcony" />
          <div class="hint">Separate with commas. Known names such as Wi-Fi, Sea view, Pool access, Bathtub and Breakfast get their own icon.</div>
        </div>
        <div class="field">
          <span class="label" id="photos-label">Photos <span class="faint">({{ photos().length }} of {{ maxPhotos }})</span></span>
          <div class="photo-grid" role="group" aria-labelledby="photos-label">
            @for (p of photos(); track p; let i = $index) {
              <figure class="photo-tile">
                <img [src]="p" alt="Photo {{ i + 1 }}" />
                @if (i === 0) { <figcaption>Cover</figcaption> }
                <div class="photo-actions">
                  @if (i > 0) { <button type="button" (click)="makeCover(i)" [attr.aria-label]="'Make photo ' + (i + 1) + ' the cover'">Make cover</button> }
                  <button type="button" class="danger" (click)="removePhoto(i)" [attr.aria-label]="'Remove photo ' + (i + 1)"><app-icon name="x" /></button>
                </div>
              </figure>
            }
            @for (n of pending(); track n) { <div class="photo-tile loading skeleton" aria-hidden="true"></div> }
            @if (photos().length + uploading() < maxPhotos) {
              <button type="button" class="photo-add" [class.over]="dragging()" (click)="picker.click()"
                      (dragover)="onDragOver($event)" (dragleave)="dragging.set(false)" (drop)="onDrop($event)">
                <strong>Upload photos</strong>
                <span>Browse, or drop files here</span>
              </button>
            }
          </div>
          <input #picker type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" multiple tabindex="-1"
                 (change)="onPick($event, picker)" />
          @if (photoError()) { <div class="field-error" role="alert">{{ photoError() }}</div> }
          <div class="hint">Up to {{ maxPhotos }} photos (JPG, PNG or WebP). The first is the cover. Without photos the room shows its designed artwork.</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" type="submit" [disabled]="busy() || uploading() > 0">{{ busy() ? 'Saving' : 'Save room' }}</button>
          <button class="btn btn-outline" type="button" (click)="cancelForm()" [disabled]="busy()">Cancel</button>
        </div>
      </form>
    }

    @if (loading()) { <div class="skeleton" style="height:240px;border-radius:18px"></div> }
    @if (!loading() && rooms().length === 0 && !error()) { <div class="panel empty">No rooms yet. Add the first one.</div> }

    @if (rooms().length > 0) {
      <div class="table-wrap">
        <table>
          <thead><tr><th>Room</th><th>Type</th><th>Guests</th><th>Per night</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            @for (r of rooms(); track r.id) {
              <tr [class.inactive]="!r.active">
                <td>
                  <div class="cell-room">
                    <div class="thumb"><app-stay-media [room]="r" /></div>
                    <div><strong>{{ title(r) }}</strong><div class="muted small">{{ r.description }}</div></div>
                  </div>
                </td>
                <td>{{ names[r.type] }}</td>
                <td class="num">{{ r.capacity }}</td>
                <td class="num">{{ r.pricePerNight | currency: 'INR' : 'symbol' : '1.0-0' }}</td>
                <td><span class="badge" [class]="r.active ? 'badge badge-ok' : 'badge'">{{ r.active ? 'On sale' : 'Hidden' }}</span></td>
                <td class="row-actions">
                  <button class="btn btn-outline btn-small" type="button" (click)="startEdit(r)">Edit</button>
                  @if (r.active) {
                    <button class="btn btn-danger btn-small" type="button" (click)="deactivate(r)" [disabled]="busyId() === r.id">Hide</button>
                  } @else {
                    <button class="btn btn-small" type="button" (click)="activate(r)" [disabled]="busyId() === r.id">Put on sale</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="hint" style="margin-top:12px">Hiding a room removes it from the guest site but keeps its booking history. Existing bookings are not cancelled.</p>
    }
  `
})
export class AdminRoomsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly types = ROOM_TYPES;
  protected readonly names = TYPE_NAMES;
  protected readonly rooms = signal<Room[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly busyId = signal('');
  protected readonly showForm = signal(false);
  protected readonly editingId = signal<string | null>(null);

  protected readonly form = new FormGroup({
    roomNumber: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(20)] }),
    type: new FormControl<(typeof ROOM_TYPES)[number]>('STANDARD', { nonNullable: true }),
    description: new FormControl('', { nonNullable: true, validators: Validators.maxLength(500) }),
    capacity: new FormControl(2, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    pricePerNight: new FormControl(3500, { nonNullable: true, validators: [Validators.required, Validators.min(0.01)] }),
    amenities: new FormControl('', { nonNullable: true, validators: Validators.maxLength(500) })
  });

  protected readonly maxPhotos = 5;
  protected readonly photos = signal<string[]>([]);
  protected readonly uploading = signal(0);
  protected readonly pending = computed(() => Array.from({ length: this.uploading() }, (_, i) => i));
  protected readonly photoError = signal('');
  protected readonly dragging = signal(false);

  ngOnInit(): void {
    this.reload();
  }

  protected title(r: Room): string {
    return roomTitle(r);
  }

  protected touched(name: 'roomNumber' | 'capacity' | 'pricePerNight'): boolean {
    const c = this.form.controls[name];
    return c.touched || c.dirty;
  }

  protected startAdd(): void {
    this.editingId.set(null);
    this.form.reset({ roomNumber: '', type: 'STANDARD', description: '', capacity: 2, pricePerNight: 3500, amenities: '' });
    this.photos.set([]);
    this.photoError.set('');
    this.error.set('');
    this.showForm.set(true);
  }

  protected startEdit(r: Room): void {
    this.editingId.set(r.id);
    this.form.reset({
      roomNumber: r.roomNumber,
      type: r.type,
      description: r.description ?? '',
      capacity: r.capacity,
      pricePerNight: r.pricePerNight,
      amenities: r.amenities ?? ''
    });
    this.photos.set(photosOf(r).slice(0, this.maxPhotos));
    this.photoError.set('');
    this.error.set('');
    this.showForm.set(true);
  }

  protected onPick(event: Event, input: HTMLInputElement): void {
    const files = Array.from(input.files ?? []);
    input.value = '';
    void this.addFiles(files);
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    void this.addFiles(Array.from(event.dataTransfer?.files ?? []));
  }

  protected removePhoto(i: number): void {
    this.photos.update(list => list.filter((_, n) => n !== i));
    this.photoError.set('');
  }

  protected makeCover(i: number): void {
    this.photos.update(list => [list[i], ...list.filter((_, n) => n !== i)]);
  }

  private async addFiles(files: File[]): Promise<void> {
    this.photoError.set('');
    const room = this.maxPhotos - this.photos().length - this.uploading();
    if (files.length > room) {
      this.photoError.set(room > 0 ? `Only the first ${room} photo${room === 1 ? ' was' : 's were'} added. A room can have ${this.maxPhotos} in total.` : `A room can have ${this.maxPhotos} photos. Remove one to add another.`);
    }
    for (const file of files.slice(0, Math.max(room, 0))) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        this.photoError.set(`${file.name} is not a JPG, PNG or WebP photo.`);
        continue;
      }
      this.uploading.update(n => n + 1);
      try {
        const ready = await this.shrink(file);
        if (ready.size > 5 * 1024 * 1024) {
          this.photoError.set(`${file.name} is larger than 5 MB.`);
          continue;
        }
        const { url } = await firstValueFrom(this.api.uploadRoomPhoto(ready));
        this.photos.update(list => (list.length < this.maxPhotos ? [...list, url] : list));
      } catch (err) {
        this.photoError.set(describeError(err, `${file.name} could not be uploaded. Please try again.`, {
          403: 'Only administrators can upload photos.',
          413: `${file.name} is larger than 5 MB.`,
          415: `${file.name} is not a JPG, PNG or WebP photo.`
        }));
      } finally {
        this.uploading.update(n => n - 1);
      }
    }
  }

  /** Phone photos are often 6 MB or more. Anything over 1 MB is scaled down to 2000 px on its longest side first. */
  private async shrink(file: File): Promise<File> {
    if (file.size <= 1_000_000) {
      return file;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.86));
      if (blob && blob.size < file.size) {
        return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
      }
    } catch {
      // Fall through and upload the original.
    }
    return file;
  }

  protected cancelForm(): void {
    this.showForm.set(false);
    this.editingId.set(null);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const body = { ...this.form.getRawValue(), imageUrl: this.photos().join(' ') };
    const id = this.editingId();
    this.busy.set(true);
    this.error.set('');
    const call: Observable<Room> = id ? this.api.updateRoom(id, body) : this.api.createRoom(body);
    call.subscribe({
      next: saved => {
        this.busy.set(false);
        this.showForm.set(false);
        this.editingId.set(null);
        this.toast.ok(`${roomTitle(saved)} saved.`);
        this.reload();
      },
      error: err => {
        this.busy.set(false);
        this.error.set(
          describeError(err, 'We could not save the room. Please try again.', {
            400: 'Please check the values and try again.',
            403: 'Only administrators can change rooms.',
            409: 'A room with that number already exists.'
          })
        );
      }
    });
  }

  protected async deactivate(r: Room): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Hide ${roomTitle(r)}?`,
      message: 'Guests will no longer see this room. Existing bookings stay in place, and you can put it back on sale later.',
      confirmLabel: 'Hide room',
      cancelLabel: 'Keep it on sale'
    });
    if (ok) {
      this.setActive(r, this.api.deactivateRoom(r.id), `${roomTitle(r)} is hidden from guests.`);
    }
  }

  protected activate(r: Room): void {
    this.setActive(r, this.api.activateRoom(r.id), `${roomTitle(r)} is on sale again.`);
  }

  private setActive(r: Room, call: Observable<unknown>, success: string): void {
    this.busyId.set(r.id);
    this.error.set('');
    call.subscribe({
      next: () => {
        this.busyId.set('');
        this.toast.ok(success);
        this.reload();
      },
      error: err => {
        this.busyId.set('');
        this.error.set(describeError(err, 'We could not update the room.', { 403: 'Only administrators can change rooms.' }));
      }
    });
  }

  private reload(): void {
    this.api.adminRooms().subscribe({
      next: rooms => {
        this.rooms.set(rooms);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(describeError(err, 'We could not load rooms.', { 403: 'Only administrators can open this page.' }));
      }
    });
  }
}
