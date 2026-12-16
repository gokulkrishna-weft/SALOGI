import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, Loader2, X, XCircle, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../lib/format';
import { STATUS_META } from '../lib/pricing';
import { useToast } from '../store';
import type { DisplayStatus } from '../types';

/* ---------- Button ---------- */

type Variant = 'primary' | 'brand' | 'secondary' | 'ghost' | 'outline-light' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent-500 text-white hover:bg-accent-600',
  brand: 'bg-brand-600 text-white hover:bg-brand-700',
  secondary: 'bg-white text-ink-900 border border-ink-300 hover:border-ink-900',
  ghost: 'text-ink-700 hover:bg-ink-100',
  'outline-light': 'border border-white/30 text-white hover:bg-white/10',
  danger: 'bg-white text-rose-600 border border-rose-200 hover:bg-rose-50',
};
const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-[52px] px-7 text-base gap-2',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  to?: string;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  full?: boolean;
}

export function Button({ variant = 'primary', size = 'md', loading, to, icon: Icon, iconRight: IconR, full, className, children, disabled, ...rest }: ButtonProps) {
  const cls = cn(
    'inline-flex select-none items-center justify-center rounded-md font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40',
    VARIANTS[variant],
    SIZES[size],
    full && 'w-full',
    className,
  );
  const inner = (
    <>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon && <Icon className="h-4 w-4" />}
      {children}
      {IconR && !loading && <IconR className="h-4 w-4" />}
    </>
  );
  if (to && !disabled)
    return (
      <Link to={to} className={cls}>
        {inner}
      </Link>
    );
  return (
    <button className={cls} disabled={disabled || loading} {...rest}>
      {inner}
    </button>
  );
}

/* ---------- Badges ---------- */

export function Badge({ children, className, icon: Icon }: { children: ReactNode; className?: string; icon?: LucideIcon }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', className ?? 'bg-ink-100 text-ink-700')}>
      {Icon && <Icon className="h-3.5 w-3.5" />}
      {children}
    </span>
  );
}

export function StatusBadge({ status, short }: { status: DisplayStatus; short?: boolean }) {
  const m = STATUS_META[status];
  const label = short ? m.short : m.label;
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset', m.tone)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', m.dot, status === 'pending' && 'animate-pulse')} />
      {label}
    </span>
  );
}

/* ---------- Logo ---------- */

export function Logo({ light, className }: { light?: boolean; className?: string }) {
  const blue = light ? '#FFFFFF' : '#0022B5';
  return (
    <span className={cn('inline-flex flex-col leading-none', className)}>
      <span className="wide flex items-end font-display text-[24px] font-black tracking-tight">
        <span style={{ color: blue }}>SA</span>
        <svg viewBox="0 0 24 30" className="mx-[1px] mb-[3px] h-[22px] w-[17px]" aria-hidden>
          <g fill="none" stroke={blue} strokeWidth="1.8">
            <rect x="2" y="1" width="7" height="6" />
            <rect x="2" y="7" width="7" height="6" />
            <rect x="2" y="13" width="20" height="9" />
            <rect x="5" y="13" width="7" height="5" />
            <rect x="15" y="17" width="7" height="5" />
          </g>
          <g fill={blue}>
            <rect x="2" y="25" width="4" height="4" />
            <rect x="10" y="25" width="4" height="4" />
            <rect x="18" y="25" width="4" height="4" />
          </g>
        </svg>
        <span className="text-accent-500">OGI</span>
      </span>
      <span className={cn('mt-0.5 self-end text-[8.5px] font-semibold tracking-wide', light ? 'text-white/70' : 'text-ink-500')}>Store Goods Solutions</span>
    </span>
  );
}

/* ---------- Image with graceful fallback ---------- */

export function Img({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  if (failed)
    return (
      <div className={cn('relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-brand-400', className)}>
        <div className="grid-texture absolute inset-0" />
        <div className="absolute inset-0 grid place-items-center text-white/40">
          <svg viewBox="0 0 24 30" className="h-10 w-8">
            <g fill="none" stroke="currentColor" strokeWidth="1.6">
              <rect x="2" y="1" width="7" height="6" />
              <rect x="2" y="7" width="7" height="6" />
              <rect x="2" y="13" width="20" height="9" />
            </g>
          </svg>
        </div>
      </div>
    );
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={cn('object-cover transition duration-700', loaded ? 'opacity-100' : 'opacity-0', className)}
      style={{ background: 'linear-gradient(135deg,#DDE4FF,#F1F3F8)' }}
    />
  );
}

/* ---------- Skeleton / Empty ---------- */

/**
 * Desktop side panel that sticks `offset` px from the top. When the screen is too short for the whole
 * panel it sticks by its bottom edge instead, so nothing is cut off and the panel never scrolls inside.
 */
export function StickyPanel({ offset, className, children }: { offset: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(offset);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setTop(Math.min(offset, window.innerHeight - el.offsetHeight - 12));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [offset]);
  return (
    <div ref={ref} className={cn('lg:sticky', className)} style={{ top }}>
      {children}
    </div>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div className={cn('animate-pulse rounded-xl bg-ink-200/60', className)} />;

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-16 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-lg bg-brand-50 text-brand-600">
        <Icon className="h-7 w-7" />
      </div>
      <h3 className="mt-5 text-lg font-bold">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-ink-500">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/* ---------- Section heading ---------- */

export function Eyebrow({ children, light }: { children: ReactNode; light?: boolean }) {
  return <span className={cn('text-[15px] font-semibold', light ? 'text-accent-400' : 'text-accent-600')}>{children}</span>;
}

/* ---------- Modal ---------- */

export function Modal({ open, onClose, title, children, size = 'md' }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; size?: 'md' | 'lg' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-end justify-center p-0 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-ink-900/50 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className={cn('relative max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-float sm:rounded-xl', size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg')}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-ink-100 bg-white/90 px-6 py-4 backdrop-blur">
              <h3 className="text-lg font-bold">{title}</h3>
              <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full text-ink-500 hover:bg-ink-100" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Toaster ---------- */

export function Toaster() {
  const { toasts, dismiss } = useToast();
  const icons = { success: CheckCircle2, info: Info, error: XCircle };
  const tones = { success: 'text-emerald-500', info: 'text-brand-500', error: 'text-rose-500' };
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[80] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-6 sm:top-6 sm:items-end">
      <AnimatePresence>
        {toasts.map((t) => {
          const I = icons[t.tone];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40 }}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-ink-200 bg-white p-4 shadow-lift"
            >
              <I className={cn('mt-0.5 h-5 w-5 shrink-0', tones[t.tone])} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{t.title}</p>
                {t.body && <p className="mt-0.5 text-sm text-ink-500">{t.body}</p>}
              </div>
              <button onClick={() => dismiss(t.id)} className="text-ink-400 hover:text-ink-700" aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Misc ---------- */

export function Field({ label, children, hint, error }: { label: string; children: ReactNode; hint?: string; error?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs text-rose-600">{error}</span> : hint && <span className="mt-1 block text-xs text-ink-400">{hint}</span>}
    </label>
  );
}

export function PageHeader({ title, subtitle, actions, crumbs }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; crumbs?: { label: string; to?: string }[] }) {
  return (
    <div className="flex flex-col gap-4 pb-8 pt-8 sm:flex-row sm:items-end sm:justify-between sm:pt-10">
      <div>
        {crumbs && (
          <nav className="mb-2 flex flex-wrap items-center gap-1.5 text-xs font-medium text-ink-400">
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1.5">
                {i > 0 && <span>/</span>}
                {c.to ? (
                  <Link to={c.to} className="hover:text-brand-600">
                    {c.label}
                  </Link>
                ) : (
                  <span className="text-ink-500">{c.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="semi-wide text-3xl font-extrabold sm:text-[40px] sm:leading-tight">{title}</h1>
        {subtitle && <p className="mt-2 text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
