import { Room, RoomType } from './models';

export const TYPE_LABELS: Record<RoomType, string> = {
  STANDARD: 'Standard room',
  DELUXE: 'Deluxe room',
  SUITE: 'Suite',
  VILLA: 'Villa'
};

export const TYPE_NAMES: Record<RoomType, string> = {
  STANDARD: 'Standard',
  DELUXE: 'Deluxe',
  SUITE: 'Suite',
  VILLA: 'Villa'
};

export const TYPE_BLURBS: Record<RoomType, string> = {
  STANDARD: 'Quiet rooms by the garden and pool.',
  DELUXE: 'More space, with a balcony or a deep bath.',
  SUITE: 'A separate living area and lounge access.',
  VILLA: 'Private beachfront villas with their own pool.'
};

/** "Deluxe room 201", "Suite 301", "Villa V01". */
export function roomTitle(room: Pick<Room, 'type' | 'roomNumber'>): string {
  return `${TYPE_LABELS[room.type] ?? room.type} ${room.roomNumber}`;
}

export function amenityList(room: Pick<Room, 'amenities'>): string[] {
  return (room.amenities ?? '')
    .split(',')
    .map(a => a.trim())
    .filter(a => a.length > 0);
}

/** Maps an amenity name to the icon that best matches it. */
export function amenityIcon(name: string): string {
  const n = name.toLowerCase();
  const rules: [string, string][] = [
    ['wi-fi', 'wifi'], ['wifi', 'wifi'], ['air', 'snow'], ['private pool', 'pool'], ['pool', 'pool'],
    ['beach', 'beach'], ['sea', 'waves'], ['garden', 'leaf'], ['balcon', 'balcony'], ['breakfast', 'coffee'],
    ['bath', 'bath'], ['lounge', 'sofa'], ['living', 'sofa'], ['butler', 'bell'], ['minibar', 'glass'], ['tv', 'tv']
  ];
  return rules.find(([key]) => n.includes(key))?.[1] ?? 'check';
}

/** A room can carry several photo addresses, separated by commas or spaces. */
export function photosOf(room: { imageUrl: string | null }): string[] {
  return (room.imageUrl ?? '')
    .split(/[\s,]+/)
    .map(u => u.trim())
    .filter(u => u.startsWith('https://') || u.startsWith('/'));
}
