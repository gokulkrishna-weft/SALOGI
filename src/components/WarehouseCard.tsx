import { BadgeCheck, Heart, Star, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { STORAGE_TYPES } from '../data/catalog';
import { cheapestZone } from '../data/warehouses';
import { cn, num, perUnit } from '../lib/format';
import { toast } from '../store';
import type { Warehouse } from '../types';
import { Img } from './ui';

export function WarehouseCard({ w, layout = 'grid', query = '' }: { w: Warehouse; layout?: 'grid' | 'list'; query?: string }) {
  const [saved, setSaved] = useState(false);
  const z = cheapestZone(w);
  const types = [...new Set(w.zones.map((x) => x.type))];
  const free = w.zones.reduce((a, x) => a + x.available, 0);
  const total = w.zones.reduce((a, x) => a + x.total, 0);
  const pct = Math.round((free / total) * 100);
  const list = layout === 'list';
  const words = w.name.split(' ');
  const last = words.pop();
  const head = words.join(' ');

  return (
    <Link
      to={`/warehouses/${w.id}${query}`}
      className={cn('group flex overflow-hidden rounded-lg border border-ink-200 bg-white transition-colors hover:border-ink-400', list ? 'flex-col sm:flex-row' : 'flex-col')}
    >
      <div className={cn('relative shrink-0 overflow-hidden bg-ink-100', list ? 'aspect-[16/10] sm:aspect-auto sm:w-72' : 'aspect-[4/3]')}>
        <Img src={w.images[0]} alt={w.name} className="h-full w-full transition-transform duration-700 group-hover:scale-[1.03]" />
        {w.instantApproval && (
          <span className="absolute left-3 top-3 flex items-center gap-1 rounded bg-white px-2 py-1 text-[12px] font-semibold text-ink-900">
            <Zap className="h-3.5 w-3.5 text-accent-500" /> Fast approval
          </span>
        )}
        <button
          onClick={(e) => {
            e.preventDefault();
            setSaved((s) => !s);
            toast(saved ? 'Removed from saved' : 'Saved', w.name, 'info');
          }}
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white text-ink-700"
          aria-label={saved ? 'Remove from saved' : 'Save warehouse'}
        >
          <Heart className={cn('h-4 w-4', saved && 'fill-accent-500 text-accent-500')} />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 truncate text-[13px] text-ink-500" title={`${w.district}, ${w.city}`}>
            {w.district}, {w.city}
          </p>
          <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold tabular-nums">
            <Star className="h-3.5 w-3.5 fill-ink-900 text-ink-900" />
            {w.rating}
            <span className="font-normal text-ink-400">({w.reviews})</span>
          </span>
        </div>
        {/* grid cards reserve two lines for the name so the rows below line up across a row of cards */}
        <h3 className={cn('mt-1 text-[17px] font-bold leading-snug', !list && 'line-clamp-2 min-h-[2.75em]')}>
          {head && `${head} `}
          {/* the tick stays glued to the last word so it never wraps onto a line by itself */}
          <span className="whitespace-nowrap">
            {last}
            {w.verified && <BadgeCheck className="mb-0.5 ml-1.5 inline h-4 w-4 text-brand-600" aria-label="Verified" />}
          </span>
        </h3>

        <p className="mt-1.5 truncate text-[13px] text-ink-500">{types.map((t) => STORAGE_TYPES[t].short).join(', ')}</p>
        {list && <p className="mt-3 line-clamp-2 max-w-[60ch] text-[14px] text-ink-500">{w.description}</p>}

        <div className="mt-auto pt-5">
          {/* free capacity bar */}
          <div className="flex items-center justify-between text-[12px] text-ink-500">
            <span>{num(free)} units free</span>
            <span className="tabular-nums">{pct}%</span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-ink-100">
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-4 text-[12px] text-ink-500">From</p>
          <p className="whitespace-nowrap text-[13px] text-ink-500">
            <span className="semi-wide text-[20px] font-extrabold text-ink-900 tabular-nums">SAR {z.pricePerUnit}</span> {perUnit(z.unit)}
          </p>
        </div>
      </div>
    </Link>
  );
}
