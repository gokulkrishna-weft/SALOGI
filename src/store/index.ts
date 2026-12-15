import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { findWarehouse } from '../data/warehouses';
import { addDays, addMonths, sar, today, uid } from '../lib/format';
import { calcPrice } from '../lib/pricing';
import type { AppNotification, Booking, Transaction, User } from '../types';

/* ---------------- seed demo data ---------------- */

const DEMO_USER: User = {
  name: 'Faisal Al-Harbi',
  email: 'faisal@najdtrading.sa',
  phone: '+966 55 123 4567',
  company: 'Najd Trading Co.',
  cr: '1010456789',
  vat: '310123456700003',
  city: 'Riyadh',
  address: 'King Fahd Road, Al Olaya, Riyadh 12211',
};

const companyOf = (u: User) => ({ name: u.company, cr: u.cr, vat: u.vat, contact: u.name, phone: u.phone, email: u.email });

function seedBooking(p: {
  ref: string;
  warehouseId: string;
  zoneId: string;
  capacity: number;
  start: string;
  months: number;
  status: Booking['status'];
  services?: string[];
}): Booking {
  const w = findWarehouse(p.warehouseId)!;
  const end = addMonths(p.start, p.months);
  const created = addDays(p.start, -10) + 'T09:30:00';
  const paid = p.status === 'paid';
  return {
    id: uid('bk_'),
    ref: p.ref,
    warehouseId: p.warehouseId,
    zoneId: p.zoneId,
    capacity: p.capacity,
    startDate: p.start,
    endDate: end,
    serviceIds: p.services ?? [],
    company: companyOf(DEMO_USER),
    pricing: calcPrice(w, p.zoneId, p.capacity, p.start, end, p.services ?? []),
    status: p.status,
    createdAt: created,
    approvedAt: p.status !== 'pending' ? addDays(p.start, -9) + 'T11:00:00' : undefined,
    signedAt: paid ? addDays(p.start, -8) + 'T15:20:00' : undefined,
    signature: paid ? { kind: 'type', value: DEMO_USER.name, name: DEMO_USER.name } : undefined,
    paidAt: paid ? addDays(p.start, -8) + 'T15:24:00' : undefined,
    paymentMethod: paid ? 'mada •••• 4821' : undefined,
    extensions: [],
  };
}

function seed() {
  const t = today();
  const bookings: Booking[] = [
    seedBooking({ ref: 'SLG-24817', warehouseId: 'wh-riyadh-sulay', zoneId: 'z1', capacity: 40, start: addMonths(t, -2), months: 4, status: 'paid', services: ['handling', 'wms'] }),
    seedBooking({ ref: 'SLG-23105', warehouseId: 'wh-jeddah-port', zoneId: 'z1', capacity: 25, start: addMonths(t, -7), months: 3, status: 'paid', services: ['handling'] }),
    seedBooking({ ref: 'SLG-25290', warehouseId: 'wh-khobar-thuqbah', zoneId: 'z1', capacity: 12, start: addDays(t, 12), months: 2, status: 'pending' }),
  ];
  const transactions: Transaction[] = bookings
    .filter((b) => b.status === 'paid')
    .map((b) => ({
      id: uid('tx_'),
      bookingId: b.id,
      bookingRef: b.ref,
      warehouseName: findWarehouse(b.warehouseId)!.name,
      type: 'Rental payment',
      method: b.paymentMethod!,
      amount: b.pricing.total,
      date: b.paidAt!,
      status: 'Paid',
    }));
  const notifications: AppNotification[] = [
    { id: uid('n_'), kind: 'booking', title: 'Booking request sent', body: `Thuqbah Smart Storage received your request ${bookings[2].ref}.`, date: new Date(Date.now() - 3600e3 * 5).toISOString(), read: false, link: `/bookings/${bookings[2].id}` },
    { id: uid('n_'), kind: 'expiry', title: 'Rental ends in 2 months', body: `Booking ${bookings[0].ref} at Al Sulay Logistics Hub ends on ${bookings[0].endDate}. Extend anytime.`, date: new Date(Date.now() - 86400e3 * 2).toISOString(), read: false, link: `/bookings/${bookings[0].id}` },
    { id: uid('n_'), kind: 'payment', title: 'Payment received', body: `${sar(bookings[0].pricing.total)} paid for ${bookings[0].ref}.`, date: bookings[0].paidAt!, read: true, link: '/payments' },
  ];
  return { bookings, transactions, notifications };
}

/* ---------------- app store ---------------- */

interface AppState {
  user: User | null;
  bookings: Booking[];
  transactions: Transaction[];
  notifications: AppNotification[];

  login: (email: string) => void;
  register: (u: Partial<User> & { name: string; email: string }) => void;
  logout: () => void;
  updateProfile: (u: Partial<User>) => void;

  createBooking: (b: Omit<Booking, 'id' | 'ref' | 'status' | 'createdAt' | 'extensions'>) => Booking;
  approveBooking: (id: string) => void;
  rejectBooking: (id: string, reason: string) => void;
  cancelBooking: (id: string) => void;
  signAgreement: (id: string, sig: NonNullable<Booking['signature']>) => void;
  payBooking: (id: string, method: string) => void;
  extendBooking: (id: string, newEnd: string, amount: number, method: string) => void;

  notify: (n: Omit<AppNotification, 'id' | 'date' | 'read'>) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  resetDemo: () => void;
}

const nowISO = () => new Date().toISOString();

export const useApp = create<AppState>()(
  persist(
    (set, get) => {
      const patch = (id: string, p: Partial<Booking>) =>
        set((s) => ({ bookings: s.bookings.map((b) => (b.id === id ? { ...b, ...p } : b)) }));
      const byId = (id: string) => get().bookings.find((b) => b.id === id)!;
      const whName = (b: Booking) => findWarehouse(b.warehouseId)?.name ?? 'Warehouse';

      return {
        user: null,
        ...seed(),

        login: (email) => set({ user: { ...DEMO_USER, email: email || DEMO_USER.email } }),
        register: (u) => set({ user: { ...DEMO_USER, ...u } }),
        logout: () => set({ user: null }),
        updateProfile: (u) => set((s) => ({ user: s.user ? { ...s.user, ...u } : s.user })),

        createBooking: (data) => {
          const b: Booking = {
            ...data,
            id: uid('bk_'),
            ref: 'SLG-' + Math.floor(25300 + Math.random() * 9000),
            status: 'pending',
            createdAt: nowISO(),
            extensions: [],
          };
          set((s) => ({ bookings: [b, ...s.bookings] }));
          get().notify({ kind: 'booking', title: 'Booking request sent', body: `${whName(b)} will review request ${b.ref} shortly.`, link: `/bookings/${b.id}` });
          return b;
        },
        approveBooking: (id) => {
          patch(id, { status: 'approved', approvedAt: nowISO() });
          const b = byId(id);
          get().notify({ kind: 'booking', title: 'Booking approved 🎉', body: `${whName(b)} approved ${b.ref}. Review and sign your agreement.`, link: `/bookings/${id}/agreement` });
        },
        rejectBooking: (id, reason) => {
          patch(id, { status: 'rejected', rejectedAt: nowISO(), rejectionReason: reason });
          const b = byId(id);
          get().notify({ kind: 'booking', title: 'Booking declined', body: `${whName(b)} could not accept ${b.ref}.`, link: `/bookings/${id}` });
        },
        cancelBooking: (id) => patch(id, { status: 'cancelled' }),
        signAgreement: (id, signature) => {
          patch(id, { status: 'signed', signedAt: nowISO(), signature });
          const b = byId(id);
          get().notify({ kind: 'agreement', title: 'Agreement signed', body: `Your rental agreement for ${b.ref} is signed. Complete payment to confirm.`, link: `/bookings/${id}/pay` });
        },
        payBooking: (id, method) => {
          const b = byId(id);
          const paidAt = nowISO();
          patch(id, { status: 'paid', paidAt, paymentMethod: method });
          set((s) => ({
            transactions: [
              { id: uid('tx_'), bookingId: id, bookingRef: b.ref, warehouseName: whName(b), type: 'Rental payment', method, amount: b.pricing.total, date: paidAt, status: 'Paid' },
              ...s.transactions,
            ],
          }));
          get().notify({ kind: 'payment', title: 'Booking confirmed', body: `${sar(b.pricing.total)} received. Your space at ${whName(b)} is reserved.`, link: `/bookings/${id}` });
        },
        extendBooking: (id, newEnd, amount, method) => {
          const b = byId(id);
          const ext = { id: uid('ex_'), fromDate: b.endDate, toDate: newEnd, amount, paidAt: nowISO() };
          patch(id, { endDate: newEnd, extensions: [...b.extensions, ext] });
          set((s) => ({
            transactions: [
              { id: uid('tx_'), bookingId: id, bookingRef: b.ref, warehouseName: whName(b), type: 'Extension payment', method, amount, date: ext.paidAt, status: 'Paid' },
              ...s.transactions,
            ],
          }));
          get().notify({ kind: 'payment', title: 'Rental extended', body: `${b.ref} now runs until ${newEnd}.`, link: `/bookings/${id}` });
        },

        notify: (n) => set((s) => ({ notifications: [{ ...n, id: uid('n_'), date: nowISO(), read: false }, ...s.notifications] })),
        markRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
        markAllRead: () => set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
        resetDemo: () => set({ ...seed() }),
      };
    },
    { name: 'salogi-app-v1' },
  ),
);

/* ---------------- toasts (not persisted) ---------------- */

export interface Toast {
  id: string;
  title: string;
  body?: string;
  tone: 'success' | 'info' | 'error';
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, 'id' | 'tone'> & { tone?: Toast['tone'] }) => void;
  dismiss: (id: string) => void;
}

export const useToast = create<ToastState>((set, get) => ({
  toasts: [],
  push: (t) => {
    const id = uid('t_');
    set((s) => ({ toasts: [...s.toasts, { tone: 'success', ...t, id }] }));
    setTimeout(() => get().dismiss(id), 4200);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = (title: string, body?: string, tone: Toast['tone'] = 'success') => useToast.getState().push({ title, body, tone });
