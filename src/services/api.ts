/**
 * Fake API layer. Every screen reads warehouse data through here so a real
 * FastAPI backend can replace these functions without touching the UI.
 */
import { WAREHOUSES } from '../data/warehouses';
import { minPrice } from '../data/warehouses';
import type { StorageType, Warehouse } from '../types';

const delay = (ms = 450) => new Promise((r) => setTimeout(r, ms + Math.random() * 250));

export interface SearchFilters {
  city?: string;
  type?: StorageType | '';
  capacity?: number;
  facilities?: string[];
  maxPrice?: number;
  instantOnly?: boolean;
  q?: string;
  sort?: 'recommended' | 'price-asc' | 'price-desc' | 'rating' | 'capacity';
}

export async function searchWarehouses(f: SearchFilters): Promise<Warehouse[]> {
  await delay();
  let list = WAREHOUSES.filter((w) => {
    if (f.city && w.city !== f.city) return false;
    const zones = f.type ? w.zones.filter((z) => z.type === f.type) : w.zones;
    if (!zones.length) return false;
    if (f.capacity && !zones.some((z) => z.available >= f.capacity!)) return false;
    if (f.maxPrice && !zones.some((z) => z.pricePerUnit <= f.maxPrice!)) return false;
    if (f.facilities?.length && !f.facilities.every((x) => w.facilities.includes(x))) return false;
    if (f.instantOnly && !w.instantApproval) return false;
    if (f.q) {
      const q = f.q.toLowerCase();
      if (![w.name, w.city, w.district].some((s) => s.toLowerCase().includes(q))) return false;
    }
    return true;
  });
  const cap = (w: Warehouse) => w.zones.reduce((a, z) => a + z.available, 0);
  switch (f.sort) {
    case 'price-asc':
      list = [...list].sort((a, b) => minPrice(a) - minPrice(b));
      break;
    case 'price-desc':
      list = [...list].sort((a, b) => minPrice(b) - minPrice(a));
      break;
    case 'rating':
      list = [...list].sort((a, b) => b.rating - a.rating);
      break;
    case 'capacity':
      list = [...list].sort((a, b) => cap(b) - cap(a));
      break;
    default:
      list = [...list].sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || b.rating - a.rating);
  }
  return list;
}

export async function getWarehouse(id: string): Promise<Warehouse | undefined> {
  await delay(300);
  return WAREHOUSES.find((w) => w.id === id);
}

export interface AvailabilityResult {
  ok: boolean;
  available: number;
  message: string;
}

/** Checks the zone has enough free capacity for the whole requested period. */
export async function checkAvailability(w: Warehouse, zoneId: string, capacity: number, start: string, end: string): Promise<AvailabilityResult> {
  await delay(350);
  const zone = w.zones.find((z) => z.id === zoneId);
  if (!zone) return { ok: false, available: 0, message: 'Storage zone not found.' };
  if (!start || !end || end <= start) return { ok: false, available: zone.available, message: 'Choose a valid rental period.' };
  // Simulate lower availability in peak months (Ramadan / Q4 season).
  const peak = ['03', '11', '12'].includes(start.slice(5, 7));
  const available = peak ? Math.floor(zone.available * 0.8) : zone.available;
  if (capacity > available)
    return { ok: false, available, message: `Only ${available.toLocaleString()} available for these dates.` };
  return { ok: true, available, message: `Available for your full rental period.` };
}

export async function simulate<T>(value: T, ms = 900): Promise<T> {
  await delay(ms);
  return value;
}
