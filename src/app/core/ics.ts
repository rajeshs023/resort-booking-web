import { Booking, Room } from './models';
import { shortRef } from './format';
import { roomTitle } from './room-utils';

const compact = (iso: string): string => iso.replace(/-/g, '');

/** Builds an all-day calendar event for a stay, in the iCalendar format every calendar app opens. */
export function stayCalendar(booking: Booking, room: Room | null): string {
  const title = room ? `Rysen Stays: ${roomTitle(room)}` : 'Rysen Stays';
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Rysen Stays//Booking//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@rysenstays`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(booking.checkIn)}`,
    `DTEND;VALUE=DATE:${compact(booking.checkOut)}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:Booking reference ${shortRef(booking.id)}. ${booking.guests} guest${booking.guests === 1 ? '' : 's'}.`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
}

export function downloadCalendar(booking: Booking, room: Room | null): void {
  const blob = new Blob([stayCalendar(booking, room)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rysen-stay-${shortRef(booking.id)}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
