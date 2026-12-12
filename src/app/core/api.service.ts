import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, shareReplay, tap } from 'rxjs';

import { AdminBooking, Booking, BookingEvent, CreateBookingRequest, Payment, Room, RoomInput } from './models';

/** Every call goes through the API gateway (proxied at /api). */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  private roomCache = new Map<string, { at: number; data: Observable<Room[]> }>();

  /** Room lists barely change, so repeat visits within 30 seconds reuse the last answer. */
  rooms(filter: { type?: string; minCapacity?: number | null; maxPrice?: number | null } = {}): Observable<Room[]> {
    const key = JSON.stringify(filter);
    const hit = this.roomCache.get(key);
    if (hit && Date.now() - hit.at < 30_000) {
      return hit.data;
    }
    const data = this.fetchRooms(filter).pipe(shareReplay(1));
    this.roomCache.set(key, { at: Date.now(), data });
    return data;
  }

  clearRoomCache(): void {
    this.roomCache.clear();
  }

  private fetchRooms(filter: { type?: string; minCapacity?: number | null; maxPrice?: number | null }): Observable<Room[]> {
    let params = new HttpParams();
    if (filter.type) {
      params = params.set('type', filter.type);
    }
    if (filter.minCapacity) {
      params = params.set('minCapacity', filter.minCapacity);
    }
    if (filter.maxPrice) {
      params = params.set('maxPrice', filter.maxPrice);
    }
    return this.http.get<Room[]>('/api/rooms', { params });
  }

  room(id: string): Observable<Room> {
    return this.http.get<Room>(`/api/rooms/${id}`);
  }

  unavailableRoomIds(checkIn: string, checkOut: string): Observable<string[]> {
    const params = new HttpParams().set('checkIn', checkIn).set('checkOut', checkOut);
    return this.http.get<string[]>('/api/bookings/unavailable-rooms', { params });
  }

  createBooking(body: CreateBookingRequest): Observable<Booking> {
    return this.http.post<Booking>('/api/bookings', body);
  }

  myBookings(): Observable<Booking[]> {
    return this.http.get<Booking[]>('/api/bookings/my');
  }

  booking(id: string): Observable<Booking> {
    return this.http.get<Booking>(`/api/bookings/${id}`);
  }

  bookingEvents(id: string): Observable<BookingEvent[]> {
    return this.http.get<BookingEvent[]>(`/api/bookings/${id}/events`);
  }

  cancelBooking(id: string): Observable<Booking> {
    return this.http.post<Booking>(`/api/bookings/${id}/cancel`, {});
  }

  // ---- Admin only (the gateway rejects these for everyone else) ----

  adminRooms(): Observable<Room[]> {
    // Falls back to the public list if the inventory service has not been updated to serve /admin yet.
    return this.http.get<Room[]>('/api/rooms/admin').pipe(catchError(() => this.http.get<Room[]>('/api/rooms')));
  }

  createRoom(body: RoomInput): Observable<Room> {
    return this.http.post<Room>('/api/rooms', body).pipe(tap(() => this.clearRoomCache()));
  }

  /** Uploads one photo (admin only) and returns the site path to store on the room. */
  uploadRoomPhoto(file: File): Observable<{ url: string }> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<{ url: string }>('/api/rooms/admin/images', form);
  }

  updateRoom(id: string, body: RoomInput): Observable<Room> {
    return this.http.put<Room>(`/api/rooms/${id}`, body).pipe(tap(() => this.clearRoomCache()));
  }

  deactivateRoom(id: string): Observable<void> {
    return this.http.delete<void>(`/api/rooms/${id}`).pipe(tap(() => this.clearRoomCache()));
  }

  activateRoom(id: string): Observable<Room> {
    return this.http.post<Room>(`/api/rooms/${id}/activate`, {}).pipe(tap(() => this.clearRoomCache()));
  }

  allBookings(): Observable<AdminBooking[]> {
    return this.http.get<AdminBooking[]>('/api/bookings');
  }

  pay(bookingId: string, cardNumber: string): Observable<Payment> {
    return this.http.post<Payment>('/api/payments', { bookingId, cardNumber });
  }
}
