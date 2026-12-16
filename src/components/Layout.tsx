import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CalendarCheck,
  ChevronDown,
  CreditCard,
  HelpCircle,
  Home,
  AtSign,
  Globe,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Phone,
  Search,
  Share2,
  User,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { cn, timeAgo } from '../lib/format';
import { toast, useApp } from '../store';
import { Button, Logo, Toaster } from './ui';

function useClickOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open, close]);
  return ref;
}

function NotificationBell({ light }: { light: boolean }) {
  const { notifications, markRead, markAllRead } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  const unread = notifications.filter((n) => !n.read).length;
  const navigate = useNavigate();

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn('relative grid h-10 w-10 place-items-center rounded-full transition', light ? 'text-white hover:bg-white/10' : 'text-ink-700 hover:bg-ink-100')}
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">{unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            // Phones: a full-width panel under the navbar, so it never runs off the screen edge.
            // Tablet and up: a dropdown anchored to the bell.
            className="fixed inset-x-3 top-[76px] z-50 overflow-hidden rounded-lg border border-ink-200 bg-white text-ink-900 shadow-lift sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[22rem]"
          >
            <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
              <p className="font-semibold">Notifications</p>
              {unread > 0 && (
                <button onClick={markAllRead} className="text-xs font-semibold text-brand-600 hover:underline">
                  Mark all read
                </button>
              )}
            </div>
            {/* on phones, leave room for the bottom tab bar */}
            <div className="max-h-[calc(100svh-230px)] overflow-y-auto sm:max-h-96">
              {notifications.slice(0, 6).map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    markRead(n.id);
                    setOpen(false);
                    if (n.link) navigate(n.link);
                  }}
                  className="flex w-full gap-3 border-b border-ink-100 px-4 py-3 text-left transition last:border-0 hover:bg-ink-50"
                >
                  <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-accent-500')} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{n.title}</span>
                    <span className="block text-xs leading-relaxed text-ink-500">{n.body}</span>
                    <span className="mt-1 block text-[11px] text-ink-400">{timeAgo(n.date)}</span>
                  </span>
                </button>
              ))}
              {notifications.length === 0 && <p className="px-4 py-8 text-center text-sm text-ink-400">You're all caught up.</p>}
            </div>
            <Link to="/notifications" onClick={() => setOpen(false)} className="block bg-ink-50 py-2.5 text-center text-sm font-semibold text-brand-600 hover:bg-ink-100">
              View all
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function UserMenu({ light }: { light: boolean }) {
  const { user, logout } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  const navigate = useNavigate();
  if (!user) return null;
  const initials = user.name.split(' ').map((p) => p[0]).slice(0, 2).join('');
  const items = [
    { to: '/bookings', label: 'My bookings', icon: CalendarCheck },
    { to: '/payments', label: 'Payments', icon: CreditCard },
    { to: '/profile', label: 'Profile', icon: User },
    { to: '/support', label: 'Help & support', icon: HelpCircle },
  ];
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className={cn('flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition', light ? 'hover:bg-white/10' : 'hover:bg-ink-100')}>
        <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-xs font-bold text-white ring-2 ring-white">{initials}</span>
        <ChevronDown className={cn('hidden h-4 w-4 sm:block', light ? 'text-white' : 'text-ink-500')} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="absolute right-0 top-12 w-64 overflow-hidden rounded-lg border border-ink-200 bg-white text-ink-900 shadow-lift">
            <div className="border-b border-ink-100 px-4 py-3">
              <p className="text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-ink-500">{user.company}</p>
            </div>
            <div className="p-1.5">
              {items.map((i) => (
                <Link key={i.to} to={i.to} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50">
                  <i.icon className="h-4 w-4 text-ink-400" />
                  {i.label}
                </Link>
              ))}
              <button
                onClick={() => {
                  logout();
                  setOpen(false);
                  toast('Signed out', 'See you soon.', 'info');
                  navigate('/');
                }}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Navbar() {
  const { pathname } = useLocation();
  const user = useApp((s) => s.user);
  const [scrolled, setScrolled] = useState(false);
  const [mobile, setMobile] = useState(false);
  const isHome = pathname === '/';
  const light = isHome && !scrolled;

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 24);
    h();
    window.addEventListener('scroll', h);
    return () => window.removeEventListener('scroll', h);
  }, []);
  useEffect(() => setMobile(false), [pathname]);

  const links = [
    { to: '/search', label: 'Find warehouses' },
    { to: '/#how', label: 'How it works' },
    { to: '/#types', label: 'Storage types' },
    { to: '/support', label: 'Support' },
  ];

  return (
    <header className={cn('fixed inset-x-0 top-0 z-50 transition-all duration-300', light ? 'bg-transparent' : 'border-b border-ink-200/70 bg-white/80 shadow-[0_1px_0_rgba(0,0,0,.02)] backdrop-blur-xl')}>
      <div className={cn(pathname === '/search' ? 'container-wide' : 'container-x', 'flex h-[72px] items-center justify-between gap-4')}>
        <Link to="/" aria-label="Salogi home">
          <Logo light={light} />
        </Link>
        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={cn('rounded-full px-4 py-2 text-sm font-medium transition', light ? 'text-white/80 hover:bg-white/10 hover:text-white' : 'text-ink-700 hover:bg-ink-100 hover:text-ink-900')}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          {user ? (
            <>
              <Link to="/bookings" className={cn('mr-1 hidden rounded-full px-4 py-2 text-sm font-semibold transition md:block', light ? 'text-white hover:bg-white/10' : 'text-ink-900 hover:bg-ink-100')}>
                My bookings
              </Link>
              <NotificationBell light={light} />
              <UserMenu light={light} />
            </>
          ) : (
            <>
              <Link to="/login" className={cn('hidden rounded-full px-4 py-2 text-sm font-semibold sm:block', light ? 'text-white hover:bg-white/10' : 'text-ink-900 hover:bg-ink-100')}>
                Log in
              </Link>
              <Button to="/register" size="sm" className="hidden sm:inline-flex">
                Get started
              </Button>
            </>
          )}
          <button onClick={() => setMobile((m) => !m)} className={cn('grid h-10 w-10 place-items-center rounded-full lg:hidden', light ? 'text-white' : 'text-ink-900')} aria-label="Menu">
            {mobile ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {mobile && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-ink-200 bg-white lg:hidden">
            <div className="container-x flex flex-col gap-1 py-4">
              {links.map((l) => (
                <Link key={l.to} to={l.to} className="rounded-md px-3 py-3 font-medium text-ink-900 hover:bg-ink-50">
                  {l.label}
                </Link>
              ))}
              {!user && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Button to="/login" variant="secondary">
                    Log in
                  </Button>
                  <Button to="/register">Get started</Button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function Footer() {
  return (
    <footer className="relative overflow-hidden bg-brand-950 text-white">
      <div className="grid-texture absolute inset-0 opacity-50" />
      {/* phones: brand on top, links in two columns; tablets: brand row, then four columns; desktop: one row */}
      <div className="container-x relative grid grid-cols-2 gap-x-6 gap-y-10 py-12 sm:grid-cols-4 lg:grid-cols-12 lg:gap-12 lg:py-16">
        <div className="col-span-2 sm:col-span-4 lg:col-span-4">
          <Logo light />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/60">Saudi Arabia’s marketplace for flexible warehouse space. Find, book and pay online, from a single pallet to a whole hall.</p>
          <div className="mt-6 flex gap-2">
            {[Globe, AtSign, Share2, MessageCircle].map((I, i) => (
              <a key={i} href="#" onClick={(e) => e.preventDefault()} className="grid h-9 w-9 place-items-center rounded-full bg-white/5 text-white/70 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white">
                <I className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>
        {[
          { h: 'Explore', l: [['Find warehouses', '/search'], ['Riyadh', '/search?city=Riyadh'], ['Jeddah', '/search?city=Jeddah'], ['Dammam', '/search?city=Dammam']] },
          { h: 'Storage', l: [['Dry storage', '/search?type=dry'], ['Chilled', '/search?type=chilled'], ['Frozen', '/search?type=frozen'], ['Open yard', '/search?type=open-yard']] },
          { h: 'Account', l: [['My bookings', '/bookings'], ['Payments', '/payments'], ['Profile', '/profile'], ['Help & support', '/support']] },
        ].map((c) => (
          <div key={c.h} className="lg:col-span-2">
            <p className="text-sm font-semibold">{c.h}</p>
            <ul className="mt-4 space-y-2.5">
              {c.l.map(([label, to]) => (
                <li key={label}>
                  <Link to={to} className="text-sm text-white/60 transition hover:text-white">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="lg:col-span-2">
          <p className="text-sm font-semibold">Contact</p>
          <ul className="mt-4 space-y-2.5 text-sm text-white/60">
            <li className="flex items-center gap-2 whitespace-nowrap">
              <Phone className="h-4 w-4 shrink-0" /> 800 123 4567
            </li>
            <li className="flex items-center gap-2 whitespace-nowrap">
              <Mail className="h-4 w-4 shrink-0" /> hello@salogi.sa
            </li>
            <li>Riyadh, Saudi Arabia</li>
          </ul>
        </div>
      </div>
      {/* on phones, leave room for the bottom tab bar so this line stays readable */}
      <div className="relative border-t border-white/10 pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-6 text-xs text-white/40 sm:flex-row">
          <p>© {new Date().getFullYear()} Salogi. All rights reserved.</p>
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-1">
            <Link to="/support" className="hover:text-white">Terms</Link>
            <Link to="/support" className="hover:text-white">Privacy</Link>
            <Link to="/support" className="hover:text-white">VAT No. 300000000000003</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function MobileTabBar() {
  const user = useApp((s) => s.user);
  const tabs = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/search', label: 'Search', icon: Search },
    { to: '/bookings', label: 'Bookings', icon: CalendarCheck },
    { to: user ? '/profile' : '/login', label: user ? 'Account' : 'Log in', icon: User },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <div className="grid grid-cols-4">
        {tabs.map((t) => (
          <NavLink key={t.label} to={t.to} end={t.end} className={({ isActive }) => cn('flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold', isActive ? 'text-brand-600' : 'text-ink-400')}>
            <t.icon className="h-5 w-5" />
            {t.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 50);
        return;
      }
    }
    window.scrollTo({ top: 0 });
  }, [pathname, hash]);
  return null;
}

export function Layout() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollManager />
      <Navbar />
      <main className={cn('flex-1', pathname !== '/' && 'pt-[72px]')}>
        <motion.div key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
          <Outlet />
        </motion.div>
      </main>
      <Footer />
      <MobileTabBar />
      <Toaster />
    </div>
  );
}

export function RequireAuth({ children }: { children: JSX.Element }) {
  const user = useApp((s) => s.user);
  const loc = useLocation();
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return children;
}
