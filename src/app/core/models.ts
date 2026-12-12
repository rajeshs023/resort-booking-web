export type RoomType = 'STANDARD' | 'DELUXE' | 'SUITE' | 'VILLA';
export type BookingStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED';

export interface Room {
  id: string;
  roomNumber: string;
  type: RoomType;
  description: string;
  capacity: number;
  pricePerNight: number;
  imageUrl: string | null;
  amenities: string | null;
  active: boolean;
}

export interface Booking {
  id: string;
  userId: string;
  roomId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  totalPrice: number;
  status: BookingStatus;
}

/** A booking as staff see it, with the guest's email and when it was made. */
export interface AdminBooking extends Booking {
  userEmail: string | null;
  createdAt: string;
}

export interface RoomInput {
  roomNumber: string;
  type: RoomType;
  description: string;
  capacity: number;
  pricePerNight: number;
  imageUrl: string;
  amenities: string;
}

export interface BookingEvent {
  eventType: string;
  details: string | null;
  at: string;
}

export interface Payment {
  id: string;
  bookingId: string;
  amount: number;
  status: 'SUCCEEDED' | 'FAILED';
  cardLast4: string;
  failureReason: string | null;
  createdAt: string;
}

/** A token, or mfaRequired with a challengeId when two-factor login is on. */
export interface AuthResponse {
  accessToken?: string;
  tokenType?: string;
  expiresInSeconds?: number;
  email: string;
  role?: string;
  mfaRequired: boolean;
  challengeId?: string;
}

export interface CreateBookingRequest {
  roomId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
}

export const ROOM_TYPES: RoomType[] = ['STANDARD', 'DELUXE', 'SUITE', 'VILLA'];
export const HOLD_MINUTES = 15;
