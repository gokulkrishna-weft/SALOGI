export type StorageType = 'dry' | 'ambient' | 'chilled' | 'frozen' | 'hazmat' | 'open-yard';
export type Unit = 'sqm' | 'pallet';

export interface StorageZone {
  id: string;
  type: StorageType;
  name: string;
  unit: Unit;
  pricePerUnit: number; // SAR per unit per month
  total: number;
  available: number;
  temperature?: string;
}

export interface AdditionalService {
  id: string;
  name: string;
  description: string;
  price: number;
  billing: 'once' | 'monthly';
}

export interface Warehouse {
  id: string;
  name: string;
  city: string;
  district: string;
  address: string;
  images: string[];
  rating: number;
  reviews: number;
  verified: boolean;
  featured?: boolean;
  instantApproval?: boolean;
  totalArea: number;
  clearHeight: number;
  loadingDocks: number;
  yearBuilt: number;
  description: string;
  zones: StorageZone[];
  facilities: string[];
  services: AdditionalService[];
  licences: string[];
  minDays: number; // shortest rental the owner accepts
  owner: { company: string; responseTime: string; since: number };
  conditions: string[];
  coords: { x: number; y: number }; // position on the stylised map (0-100)
}

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'signed' | 'paid' | 'cancelled';
export type DisplayStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'signed'
  | 'upcoming'
  | 'active'
  | 'completed'
  | 'cancelled';

export interface PriceLine {
  label: string;
  amount: number;
}

export interface PriceBreakdown {
  months: number;
  extraDays?: number;
  days: number;
  storage: number;
  services: PriceLine[];
  subtotal: number;
  vat: number;
  total: number;
}

export interface Extension {
  id: string;
  fromDate: string;
  toDate: string;
  amount: number;
  paidAt: string;
}

export interface Booking {
  id: string;
  ref: string;
  warehouseId: string;
  zoneId: string;
  capacity: number;
  startDate: string;
  endDate: string;
  serviceIds: string[];
  notes?: string;
  company: { name: string; cr: string; vat: string; contact: string; phone: string; email: string };
  pricing: PriceBreakdown;
  status: BookingStatus;
  createdAt: string;
  approvedAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  signedAt?: string;
  signature?: { kind: 'draw' | 'type'; value: string; name: string };
  paidAt?: string;
  paymentMethod?: string;
  extensions: Extension[];
}

export interface Transaction {
  id: string;
  bookingId: string;
  bookingRef: string;
  warehouseName: string;
  type: 'Rental payment' | 'Extension payment';
  method: string;
  amount: number;
  date: string;
  status: 'Paid' | 'Refunded';
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  date: string;
  read: boolean;
  link?: string;
  kind: 'booking' | 'payment' | 'agreement' | 'expiry' | 'system';
}

export interface User {
  name: string;
  email: string;
  phone: string;
  company: string;
  cr: string;
  vat: string;
  city: string;
  address: string;
}
