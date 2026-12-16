import { Check, Pencil } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { JourneySteps, PriceSummary } from '../components/booking';
import { Button, EmptyState, Field, Img } from '../components/ui';
import { STORAGE_TYPES } from '../data/catalog';
import { findWarehouse } from '../data/warehouses';
import { cn, fmtDate, num, sar, unitLabel } from '../lib/format';
import { calcPrice, durationLabel } from '../lib/pricing';
import { simulate } from '../services/api';
import { toast, useApp } from '../store';
import { PackageX } from 'lucide-react';

const GOODS = ['General merchandise', 'Food and beverages', 'Cosmetics and personal care', 'Electronics', 'Pharmaceuticals', 'Auto parts', 'Chemicals', 'Other'];

export default function BookingReview() {
  const { warehouseId = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, createBooking } = useApp();
  const w = findWarehouse(warehouseId);

  const zoneId = params.get('zone') ?? w?.zones[0].id ?? '';
  const capacity = Number(params.get('qty')) || 1;
  const start = params.get('start') ?? '';
  const end = params.get('end') ?? '';

  // services ticked on the warehouse page arrive pre-selected
  const [services, setServices] = useState<string[]>(() => (params.get('services') ?? '').split(',').filter((id) => w?.services.some((s) => s.id === id)));
  const [goods, setGoods] = useState(GOODS[0]);
  const [notes, setNotes] = useState('');
  const [company, setCompany] = useState({
    name: user?.company ?? '',
    cr: user?.cr ?? '',
    vat: user?.vat ?? '',
    contact: user?.name ?? '',
    phone: user?.phone ?? '',
    email: user?.email ?? '',
  });
  const [editCompany, setEditCompany] = useState(false);
  const [agree, setAgree] = useState(false);
  const [sending, setSending] = useState(false);

  const price = useMemo(() => (w ? calcPrice(w, zoneId, capacity, start, end, services) : null), [w, zoneId, capacity, start, end, services]);

  if (!w || !price || !start || !end)
    return (
      <div className="container-x py-16">
        <EmptyState icon={PackageX} title="We couldn’t load this request" body="The link is missing some details. Go back to the warehouse and choose your space again." action={<Button to="/search">Search warehouses</Button>} />
      </div>
    );

  const zone = w.zones.find((z) => z.id === zoneId)!;
  const T = STORAGE_TYPES[zone.type];

  const submit = async () => {
    setSending(true);
    await simulate(true, 1100);
    const b = createBooking({
      warehouseId: w.id,
      zoneId,
      capacity,
      startDate: start,
      endDate: end,
      serviceIds: services,
      notes: [`Goods: ${goods}`, notes].filter(Boolean).join('\n'),
      company,
      pricing: price,
    });
    toast('Request sent', `${w.owner.company} usually replies ${w.owner.responseTime}.`);
    navigate(`/bookings/${b.id}?new=1`, { replace: true });
  };

  return (
    <div className="container-x pb-24">
      <div className="pt-8">
        <JourneySteps current={0} />
        <h1 className="semi-wide mt-6 text-[32px] font-extrabold leading-tight sm:text-[40px]">Review your request</h1>
        <p className="mt-2 max-w-[60ch] text-[16px] text-ink-500">The owner checks your details and goods before approving. Nothing is charged at this step.</p>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          {/* space */}
          <section className="rounded-lg border border-ink-200 bg-white">
            <header className="flex items-center justify-between border-b border-ink-200 px-6 py-4">
              <h2 className="text-[18px] font-bold">Space</h2>
              <Link to={`/warehouses/${w.id}?start=${start}&end=${end}&capacity=${capacity}&type=${zone.type}`} className="flex items-center gap-1.5 text-[14px] font-semibold text-brand-600 hover:text-brand-800">
                <Pencil className="h-3.5 w-3.5" /> Change
              </Link>
            </header>
            <div className="flex flex-col gap-5 p-6 sm:flex-row">
              <Img src={w.images[0]} alt={w.name} className="h-28 w-full shrink-0 rounded-md sm:w-40" />
              <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-3 text-[15px]">
                <div className="col-span-2">
                  <dt className="text-[13px] text-ink-500">Warehouse</dt>
                  <dd className="font-semibold">
                    {w.name}, {w.city}
                  </dd>
                </div>
                <div>
                  <dt className="text-[13px] text-ink-500">Zone</dt>
                  <dd className="font-semibold">{zone.name}</dd>
                  <dd className="flex items-center gap-1 text-[13px] text-ink-500">
                    <T.icon className="h-3.5 w-3.5" /> {T.label}
                  </dd>
                </div>
                <div>
                  <dt className="text-[13px] text-ink-500">Capacity</dt>
                  <dd className="font-semibold tabular-nums">
                    {num(capacity)} {unitLabel(zone.unit, capacity)}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[13px] text-ink-500">Rental period</dt>
                  <dd className="font-semibold">
                    {fmtDate(start)} to {fmtDate(end)}{' '}
                    <span className="font-normal text-ink-500">
                      ({price.days} days, billed as {durationLabel(price.months, price.extraDays)})
                    </span>
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {/* goods */}
          <section className="rounded-lg border border-ink-200 bg-white">
            <header className="border-b border-ink-200 px-6 py-4">
              <h2 className="text-[18px] font-bold">What you’re storing</h2>
            </header>
            <div className="space-y-5 p-6">
              <div className="flex flex-wrap gap-2">
                {GOODS.map((g) => (
                  <button key={g} onClick={() => setGoods(g)} className={cn('chip', goods === g && 'chip-active')}>
                    {g}
                  </button>
                ))}
              </div>
              <Field label="Notes for the owner (optional)" hint="Pallet height, weight, delivery schedule or handling needs.">
                <textarea className="input min-h-[96px] resize-y" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="For example: 1.6 m pallets, about 600 kg each, first delivery on the start date." />
              </Field>
            </div>
          </section>

          {/* services */}
          <section className="rounded-lg border border-ink-200 bg-white">
            <header className="border-b border-ink-200 px-6 py-4">
              <h2 className="text-[18px] font-bold">Optional services</h2>
            </header>
            <ul className="divide-y divide-ink-200">
              {w.services.map((s) => {
                const on = services.includes(s.id);
                return (
                  <li key={s.id}>
                    <button onClick={() => setServices(on ? services.filter((x) => x !== s.id) : [...services, s.id])} className="flex w-full items-start gap-4 px-6 py-4 text-left hover:bg-ink-50" aria-pressed={on}>
                      <span className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border-2 transition-colors', on ? 'border-brand-600 bg-brand-600' : 'border-ink-300')}>{on && <Check className="h-3 w-3 text-white" />}</span>
                      <span className="flex-1">
                        <span className="block font-semibold">{s.name}</span>
                        <span className="block text-[14px] text-ink-500">{s.description}</span>
                      </span>
                      <span className="shrink-0 text-right text-[15px] font-semibold tabular-nums">
                        {sar(s.price)}
                        <span className="block text-[12px] font-normal text-ink-500">{s.billing === 'monthly' ? 'a month' : 'one time'}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* company */}
          <section className="rounded-lg border border-ink-200 bg-white">
            <header className="flex items-center justify-between border-b border-ink-200 px-6 py-4">
              <h2 className="text-[18px] font-bold">Billing details</h2>
              <button onClick={() => setEditCompany((e) => !e)} className="flex items-center gap-1.5 text-[14px] font-semibold text-brand-600 hover:text-brand-800">
                <Pencil className="h-3.5 w-3.5" /> {editCompany ? 'Done' : 'Edit'}
              </button>
            </header>
            {editCompany ? (
              <div className="grid gap-4 p-6 sm:grid-cols-2">
                {(
                  [
                    ['name', 'Company name'],
                    ['cr', 'Commercial registration'],
                    ['vat', 'VAT number'],
                    ['contact', 'Contact person'],
                    ['phone', 'Mobile'],
                    ['email', 'Email'],
                  ] as const
                ).map(([k, l]) => (
                  <Field key={k} label={l}>
                    <input className="input" value={company[k]} onChange={(e) => setCompany({ ...company, [k]: e.target.value })} />
                  </Field>
                ))}
              </div>
            ) : (
              <dl className="grid gap-x-6 gap-y-3 p-6 text-[15px] sm:grid-cols-3">
                {(
                  [
                    ['Company', company.name],
                    ['CR number', company.cr],
                    ['VAT number', company.vat],
                    ['Contact', company.contact],
                    ['Mobile', company.phone],
                    ['Email', company.email],
                  ] as const
                ).map(([l, v]) => (
                  <div key={l}>
                    <dt className="text-[13px] text-ink-500">{l}</dt>
                    <dd className="truncate font-medium">{v || '—'}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        </div>

        <aside>
          <div className="space-y-5 lg:sticky lg:top-[96px]">
            <div className="rounded-lg border border-ink-200 bg-white p-6">
              <h2 className="text-[18px] font-bold">Price</h2>
              <div className="mt-4">
                <PriceSummary p={price} />
              </div>
            </div>
            <div className="rounded-lg border border-ink-200 bg-white p-6">
              <h2 className="text-[16px] font-bold">What happens next</h2>
              <ol className="mt-4 space-y-3 text-[14px] text-ink-700">
                {[`${w.owner.company} reviews your request, usually ${w.owner.responseTime}.`, 'Once approved, you sign the agreement on screen.', `You pay ${sar(price.total, { decimals: true })} to confirm the booking.`].map((t, i) => (
                  <li key={t} className="flex gap-3">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink-100 text-[12px] font-bold">{i + 1}</span>
                    {t}
                  </li>
                ))}
              </ol>
              <label className="mt-6 flex items-start gap-2.5 text-[14px] text-ink-700">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
                I confirm the goods description is accurate and accept the warehouse rental conditions.
              </label>
              <Button full size="lg" className="mt-5" disabled={!agree} loading={sending} onClick={submit}>
                Send request
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
