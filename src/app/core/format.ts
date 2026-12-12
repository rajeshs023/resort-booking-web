/** What each booking event means, in words a person would use. */
export const EVENT_LABELS: Record<string, string> = {
  BOOKING_CREATED: 'Room held',
  PAYMENT_FAILED: 'Payment failed',
  PAYMENT_RECEIVED: 'Payment received',
  BOOKING_CONFIRMED: 'Booking confirmed',
  BOOKING_CANCELLED: 'Booking cancelled',
  BOOKING_EXPIRED: 'Hold expired',
  PAYMENT_AFTER_CANCELLATION: 'Payment after cancellation (refund needed)'
};

/** The short reference shown in emails, for example "98B1C1F6". */
export function shortRef(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

/** Upper-case status text for the coloured status chip. */
export function statusText(status: string): string {
  return status === 'PENDING_PAYMENT' ? 'AWAITING PAYMENT' : status;
}
