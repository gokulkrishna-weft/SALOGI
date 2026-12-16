import { motion } from 'framer-motion';
import { Check, LayoutGrid, List, Map as MapIcon, PackageSearch, RotateCcw, Search as SearchIcon, SlidersHorizontal, Star, X, Zap } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, EmptyState, Img, Modal, Skeleton, StickyPanel } from '../components/ui';
import { WarehouseCard } from '../components/WarehouseCard';
import { CITIES, FACILITIES, STORAGE_TYPES } from '../data/catalog';
import { minPrice } from '../data/warehouses';
import { cn, fmtDate, sar } from '../lib/format';
import { searchWarehouses, type SearchFilters } from '../services/api';
import type { StorageType, Warehouse } from '../types';

type View = 'grid' | 'list' | 'map';

export default function Search() {
  const [params, setParams] = useSearchParams();
  const [results, setResults] = useState<Warehouse[] | null>(null);
  const [view, setView] = useState<View>('grid');
  const [drawer, setDrawer] = useState(false);
  const [allFacilities, setAllFacilities] = useState(false);
  const [q, setQ] = useState(params.get('q') ?? '');

  const filters: SearchFilters = useMemo(
    () => ({
      city: params.get('city') ?? '',
      type: (params.get('type') as StorageType) ?? '',
      capacity: Number(params.get('capacity')) || undefined,
      maxPrice: Number(params.get('maxPrice')) || undefined,
      facilities: params.get('facilities')?.split(',').filter(Boolean) ?? [],
      instantOnly: params.get('instant') === '1',
      q: params.get('q') ?? '',
      sort: (params.get('sort') as SearchFilters['sort']) ?? 'recommended',
    }),
    [params],
  );

  useEffect(() => {
    let live = true;
    setResults(null);
    searchWarehouses(filters).then((r) => live && setResults(r));
    return () => {
      live = false;
    };
  }, [filters]);

  const set = (k: string, v: string | undefined) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };
  const toggleFacility = (f: string) => {
    const cur = filters.facilities ?? [];
    set('facilities', (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]).join(','));
  };
  const reset = () => {
    const p = new URLSearchParams();
    ['start', 'end'].forEach((k) => params.get(k) && p.set(k, params.get(k)!));
    setParams(p, { replace: true });
    setQ('');
  };

  // carry booking intent (dates / capacity / type) to detail pages
  const carry = useMemo(() => {
    const p = new URLSearchParams();
    ['start', 'end', 'capacity', 'type'].forEach((k) => params.get(k) && p.set(k, params.get(k)!));
    const s = p.toString();
    return s ? `?${s}` : '';
  }, [params]);

  const activeCount = [filters.city, filters.type, filters.capacity, filters.maxPrice, filters.instantOnly, ...(filters.facilities ?? [])].filter(Boolean).length;

  const FilterPanel = (
    <div className="space-y-7">
      <section>
        <p className="label">City</p>
        <div className="flex flex-wrap gap-2">
          {['', ...CITIES.map((c) => c.name)].map((c) => (
            <button key={c || 'all'} onClick={() => set('city', c)} className={cn('chip', filters.city === c && 'chip-active')}>
              {c || 'All'}
            </button>
          ))}
        </div>
      </section>
      <section>
        <p className="label">Storage type</p>
        <div className="grid grid-cols-2 gap-2">
          {(Object.entries(STORAGE_TYPES) as [StorageType, (typeof STORAGE_TYPES)[StorageType]][]).map(([k, t]) => (
            <button
              key={k}
              onClick={() => set('type', filters.type === k ? '' : k)}
              className={cn('flex items-center gap-2 rounded-md border px-3 py-2.5 text-left text-sm font-medium transition', filters.type === k ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-ink-200 hover:border-ink-300')}
            >
              <t.icon className="h-4 w-4 shrink-0" />
              {t.short}
            </button>
          ))}
        </div>
      </section>
      <section>
        <p className="label">Capacity needed</p>
        <input className="input" inputMode="numeric" placeholder="Pallets or m²" value={params.get('capacity') ?? ''} onChange={(e) => set('capacity', e.target.value.replace(/\D/g, ''))} />
      </section>
      <section>
        <div className="flex items-center justify-between">
          <p className="label">Max price / unit / month</p>
          <span className="mb-1.5 text-xs font-semibold text-brand-600">{filters.maxPrice ? sar(filters.maxPrice) : 'Any'}</span>
        </div>
        <input type="range" min={10} max={130} step={5} value={filters.maxPrice ?? 130} onChange={(e) => set('maxPrice', e.target.value === '130' ? undefined : e.target.value)} className="w-full accent-brand-600" />
        <div className="flex justify-between text-[11px] text-ink-400">
          <span>SAR 10</span>
          <span>SAR 130+</span>
        </div>
      </section>
      <section>
        <button onClick={() => set('instant', filters.instantOnly ? undefined : '1')} className="flex w-full items-center justify-between rounded-md border border-ink-200 px-4 py-3 text-sm font-medium">
          <span className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-accent-500" /> Fast approval only
          </span>
          <span className={cn('relative h-6 w-10 rounded-full transition', filters.instantOnly ? 'bg-brand-600' : 'bg-ink-200')}>
            <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', filters.instantOnly ? 'left-[18px]' : 'left-0.5')} />
          </span>
        </button>
      </section>
      <section>
        <p className="label">Facilities</p>
        <div className="space-y-1">
          {FACILITIES.filter((f, i) => allFacilities || i < 6 || filters.facilities?.includes(f)).map((f) => {
            const on = filters.facilities?.includes(f);
            return (
              <button key={f} onClick={() => toggleFacility(f)} className="flex w-full items-center gap-3 rounded-lg px-1 py-1.5 text-left text-sm text-ink-700 hover:text-ink-900">
                <span className={cn('grid h-5 w-5 place-items-center rounded-md border-2 transition', on ? 'border-brand-600 bg-brand-600' : 'border-ink-300')}>{on && <Check className="h-3 w-3 text-white" />}</span>
                {f}
              </button>
            );
          })}
        </div>
        {FACILITIES.length > 6 && (
          <button onClick={() => setAllFacilities((v) => !v)} className="mt-2 px-1 text-sm font-semibold text-brand-600 hover:text-brand-800">
            {allFacilities ? 'Show fewer' : `Show all ${FACILITIES.length}`}
          </button>
        )}
      </section>
    </div>
  );

  return (
    <div className="container-wide pb-20">
      {/* Header + search box */}
      <div className="flex flex-col gap-5 pb-6 pt-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="semi-wide text-3xl font-extrabold sm:text-[40px]">{filters.city ? `Warehouses in ${filters.city}` : 'All warehouses'}</h1>
          <p className="mt-1.5 text-ink-500 sm:hidden">
            {results ? `${results.length} verified ${results.length === 1 ? 'space' : 'spaces'}` : 'Searching…'}
            {params.get('start') && params.get('end') && (
              <>
                {' '}for {fmtDate(params.get('start')!)} to {fmtDate(params.get('end')!)}
              </>
            )}
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            set('q', q.trim() || undefined);
          }}
          className="relative w-full lg:w-96"
        >
          <SearchIcon className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or district" className="input h-12 rounded-full pl-11 pr-24" />
          <button className="absolute right-1.5 top-1.5 h-9 rounded-full bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700">Search</button>
        </form>
      </div>

      {/* Toolbar */}
      <div className="sticky top-[72px] z-30 -mx-4 mb-6 flex items-center gap-2 border-b border-ink-200/70 bg-ink-50/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-lg sm:border sm:bg-white/90 sm:px-3">
        <button onClick={() => setDrawer(true)} className="chip shrink-0 lg:hidden">
          <SlidersHorizontal className="h-4 w-4" /> Filters {activeCount > 0 && <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-600 text-[10px] text-white">{activeCount}</span>}
        </button>
        <div className="no-scrollbar hidden flex-1 items-center gap-2 overflow-x-auto sm:flex">
          <p className="shrink-0 px-2 text-[14px] text-ink-500">
            <span className="font-semibold text-ink-900">{results ? `${results.length} verified ${results.length === 1 ? 'space' : 'spaces'}` : 'Searching…'}</span>
            {params.get('start') && params.get('end') && (
              <>
                {' '}for {fmtDate(params.get('start')!)} to {fmtDate(params.get('end')!)}
              </>
            )}
          </p>
          {filters.city && <ActiveChip label={filters.city} onClear={() => set('city', '')} />}
          {filters.type && <ActiveChip label={STORAGE_TYPES[filters.type].label} onClear={() => set('type', '')} />}
          {filters.capacity && <ActiveChip label={`≥ ${filters.capacity} units free`} onClear={() => set('capacity', '')} />}
          {filters.maxPrice && <ActiveChip label={`≤ ${sar(filters.maxPrice)}`} onClear={() => set('maxPrice', '')} />}
          {filters.instantOnly && <ActiveChip label="Fast approval" onClear={() => set('instant', '')} />}
          {filters.q && <ActiveChip label={`“${filters.q}”`} onClear={() => (set('q', ''), setQ(''))} />}
          {filters.facilities?.map((f) => <ActiveChip key={f} label={f} onClear={() => toggleFacility(f)} />)}
          {activeCount > 0 && (
            <button onClick={reset} className="flex shrink-0 items-center gap-1 px-2 text-sm font-semibold text-brand-600 hover:underline">
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          )}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <select value={filters.sort} onChange={(e) => set('sort', e.target.value === 'recommended' ? undefined : e.target.value)} className="h-9 w-[124px] rounded-full border border-ink-200 bg-white px-3 text-sm font-medium outline-none sm:w-auto" aria-label="Sort by">
            <option value="recommended">Recommended</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="rating">Top rated</option>
            <option value="capacity">Most capacity</option>
          </select>
          <div className="flex rounded-full border border-ink-200 bg-white p-0.5">
            {(
              [
                ['grid', LayoutGrid],
                ['list', List],
                ['map', MapIcon],
              ] as const
            ).map(([v, I]) => (
              <button key={v} onClick={() => setView(v)} className={cn('h-8 w-8 place-items-center rounded-full transition', v === 'list' ? 'hidden sm:grid' : 'grid', view === v ? 'bg-brand-600 text-white' : 'text-ink-500 hover:text-ink-900')} aria-label={v}>
                <I className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="hidden lg:block">
          <StickyPanel offset={148}>
            <div className="card p-5">{FilterPanel}</div>
          </StickyPanel>
        </aside>

        <div>
          {!results ? (
            <div className={cn('grid gap-6', view === 'list' ? 'grid-cols-1' : 'grid-cols-[repeat(auto-fill,minmax(260px,1fr))]')}>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="card overflow-hidden">
                  <Skeleton className="aspect-[16/10] rounded-none" />
                  <div className="space-y-3 p-5">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : results.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="No warehouses match your filters"
              body="Try another city, a different storage type or lower capacity. New spaces are added every week."
              action={
                <Button onClick={reset} variant="brand" icon={RotateCcw}>
                  Clear filters
                </Button>
              }
            />
          ) : view === 'map' ? (
            <MapView list={results} carry={carry} />
          ) : (
            <div className={cn('grid gap-6', view === 'list' ? 'grid-cols-1' : 'grid-cols-[repeat(auto-fill,minmax(260px,1fr))]')}>
              {results.map((w) => (
                <WarehouseCard key={w.id} w={w} layout={view} query={carry} />
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal open={drawer} onClose={() => setDrawer(false)} title="Filters">
        {FilterPanel}
        <div className="sticky bottom-0 -mx-6 -mb-6 mt-6 flex gap-2 border-t border-ink-100 bg-white p-4">
          <Button variant="secondary" onClick={reset}>
            Reset
          </Button>
          <Button full variant="brand" onClick={() => setDrawer(false)}>
            Show {results?.length ?? ''} results
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function ActiveChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-50 py-1 pl-3 pr-1 text-sm font-medium text-brand-700">
      {label}
      <button onClick={onClear} className="grid h-5 w-5 place-items-center rounded-full hover:bg-brand-100" aria-label={`Remove ${label}`}>
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

/* Stylised map of the Kingdom with warehouse pins */
function MapView({ list, carry }: { list: Warehouse[]; carry: string }) {
  const [sel, setSel] = useState<Warehouse>(list[0]);
  useEffect(() => setSel(list[0]), [list]);
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="card relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-brand-50 to-white">
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
          <path
            d="M14 30 L30 18 L45 20 L58 14 L70 22 L78 30 L88 34 L92 46 L86 60 L80 74 L66 86 L48 90 L34 84 L24 76 L18 64 L12 50 Z"
            fill="#fff"
            stroke="#B9C6FF"
            strokeWidth=".6"
          />
          <path d="M14 30 L30 18 L45 20 L58 14 L70 22 L78 30 L88 34 L92 46 L86 60 L80 74 L66 86 L48 90 L34 84 L24 76 L18 64 L12 50 Z" fill="url(#g)" opacity=".5" />
          <defs>
            <pattern id="g" width="4" height="4" patternUnits="userSpaceOnUse">
              <path d="M4 0 L0 0 0 4" fill="none" stroke="#DDE4FF" strokeWidth=".3" />
            </pattern>
          </defs>
        </svg>
        {[
          ['Riyadh', 50, 40],
          ['Jeddah', 15, 64],
          ['Dammam', 80, 33],
          ['Khobar', 87, 47],
        ].map(([n, x, y]) => (
          <span key={n as string} className="absolute text-[11px] font-bold text-ink-300" style={{ left: `${x}%`, top: `${y}%` }}>
            {n}
          </span>
        ))}
        {list.map((w) => (
          <button
            key={w.id}
            onClick={() => setSel(w)}
            className={cn(
              'absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold shadow-lift transition hover:z-10 hover:scale-110',
              sel?.id === w.id ? 'z-10 scale-110 bg-accent-500 text-white' : 'bg-white text-ink-900 ring-1 ring-ink-300',
            )}
            style={{ left: `${w.coords.x}%`, top: `${w.coords.y}%` }}
          >
            SAR {minPrice(w)}
          </button>
        ))}
      </div>
      {sel && (
        <motion.div key={sel.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="card overflow-hidden">
          <Img src={sel.images[0]} alt={sel.name} className="aspect-[16/10] w-full" />
          <div className="p-5">
            <p className="text-xs text-ink-400">
              {sel.district}, {sel.city}
            </p>
            <h3 className="mt-1 text-lg font-bold">{sel.name}</h3>
            <p className="mt-1 flex items-center gap-1 text-sm">
              <Star className="h-4 w-4 fill-ink-900 text-ink-900" /> {sel.rating} from {sel.reviews} reviews
            </p>
            <p className="mt-3 line-clamp-3 text-sm text-ink-500">{sel.description}</p>
            <Link to={`/warehouses/${sel.id}${carry}`} className="mt-5 flex h-11 items-center justify-center rounded-md bg-brand-600 text-sm font-semibold text-white hover:bg-brand-700">
              View warehouse
            </Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
