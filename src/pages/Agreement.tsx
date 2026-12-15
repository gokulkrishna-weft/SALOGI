import { ArrowDown, Check, Download, Lock, Printer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { JourneySteps, SignaturePad } from '../components/booking';
import { Button, Logo } from '../components/ui';
import { STORAGE_TYPES } from '../data/catalog';
import { findWarehouse } from '../data/warehouses';
import { cn, fmtDate, fmtDateTime, num, sar, unitLabel } from '../lib/format';
import { simulate } from '../services/api';
import { toast, useApp } from '../store';

export default function Agreement() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { bookings, user, signAgreement } = useApp();
  const b = bookings.find((x) => x.id === id);
  const [readAll, setReadAll] = useState(false);
  const [agree, setAgree] = useState(false);
  const [sig, setSig] = useState<{ kind: 'draw' | 'type'; value: string } | null>(null);
  const [signing, setSigning] = useState(false);
  const docRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = docRef.current;
    if (!el) return;
    const check = () => el.scrollTop + el.clientHeight >= el.scrollHeight - 24 && setReadAll(true);
    check();
    el.addEventListener('scroll', check);
    return () => el.removeEventListener('scroll', check);
  }, [b?.id]);

  if (!b) return <Navigate to="/bookings" replace />;
  if (b.status === 'pending' || b.status === 'rejected' || b.status === 'cancelled') return <Navigate to={`/bookings/${b.id}`} replace />;

  const w = findWarehouse(b.warehouseId)!;
  const z = w.zones.find((x) => x.id === b.zoneId)!;
  const signed = !!b.signedAt;
  const services = w.services.filter((s) => b.serviceIds.includes(s.id));

  const sign = async () => {
    if (!sig) return;
    setSigning(true);
    await simulate(true, 1000);
    signAgreement(b.id, { ...sig, name: user?.name ?? b.company.contact });
    toast('Agreement signed', 'Next, pay to confirm your booking.');
    navigate(`/bookings/${b.id}/pay`);
  };

  const clauses: [string, string][] = [
    ['Premises', `The Owner rents to the Customer ${num(b.capacity)} ${unitLabel(z.unit, b.capacity)} in the “${z.name}” zone (${STORAGE_TYPES[z.type].label}, ${z.temperature ?? STORAGE_TYPES[z.type].temp}) at ${w.name}, ${w.address}.`],
    ['Term', `The rental starts on ${fmtDate(b.startDate)} and ends on ${fmtDate(b.endDate)}. Capacity is allocated to the Customer from the start date and released after the end date. The term may be extended through Salogi, subject to available capacity and advance payment.`],
    ['Rent and payment', `The total rent for the term is ${sar(b.pricing.total, { decimals: true })} including VAT of ${sar(b.pricing.vat, { decimals: true })}. It is payable in full, in advance, through Salogi before the start date. The booking is confirmed only when payment is received.`],
    ['Services', services.length ? `The Owner will provide: ${services.map((s) => s.name.toLowerCase()).join(', ')}, at the rates shown on the booking.` : 'No additional services are included. Services can be added later by written agreement.'],
    ['Use of space', 'The Customer will store only the goods declared in the booking request. Goods that are hazardous, illegal or outside the Owner’s licences may not be stored unless agreed in writing and permitted by the relevant licence.'],
    ['Access', 'The Customer may access the goods during the Owner’s operating hours with at least 24 hours’ notice. After-hours access may be arranged and charged separately.'],
    ['Liability and insurance', 'The Owner will take reasonable care of the goods and maintain the facility, its fire safety systems and its licences. The Customer is responsible for insuring the goods unless goods insurance is included in the services above.'],
    ['Cancellation', 'Once payment is made, the rent is non-refundable except where the Owner cannot provide the space. In that case the Customer receives a full refund through Salogi.'],
    ['End of rental', 'The Customer will remove all goods by the end date. Goods left after the end date may be charged at the daily equivalent of the monthly rate.'],
    ['Governing law', 'This agreement is governed by the laws of the Kingdom of Saudi Arabia. Disputes will first be referred to Salogi for mediation.'],
  ];

  return (
    <div className="container-x pb-24">
      <div className="pt-8">
        <JourneySteps current={signed ? 3 : 2} />
        <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="semi-wide text-[30px] font-extrabold leading-tight sm:text-[38px]">{signed ? 'Rental agreement' : 'Review and sign'}</h1>
            <p className="mt-2 text-[15px] text-ink-500">
              Booking{' '}
              <Link to={`/bookings/${b.id}`} className="font-semibold text-brand-600 hover:text-brand-800">
                {b.ref}
              </Link>{' '}
              at {w.name}
            </p>
          </div>
          {signed && (
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" icon={Printer} onClick={() => window.print()}>
                Print
              </Button>
              <Button variant="secondary" size="sm" icon={Download} onClick={() => toast('Download started', `Agreement-${b.ref}.pdf`, 'info')}>
                Download PDF
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        {/* the document */}
        <div className="relative">
          <div ref={docRef} className={cn('overflow-y-auto rounded-lg border border-ink-200 bg-white px-6 py-8 sm:px-12 sm:py-12', !signed && 'max-h-[70vh]')}>
            <div className="flex items-start justify-between gap-6 border-b border-ink-200 pb-6">
              <Logo />
              <div className="text-right text-[13px] text-ink-500">
                <p>Agreement no. AGR-{b.ref.replace('SLG-', '')}</p>
                <p>Generated {fmtDate(b.approvedAt ?? b.createdAt)}</p>
              </div>
            </div>
            <h2 className="semi-wide mt-8 text-[24px] font-extrabold">Warehouse space rental agreement</h2>
            <div className="mt-6 grid gap-6 text-[15px] sm:grid-cols-2">
              <div>
                <p className="text-[13px] text-ink-500">Owner</p>
                <p className="font-semibold">{w.owner.company}</p>
                <p className="text-ink-700">{w.address}</p>
              </div>
              <div>
                <p className="text-[13px] text-ink-500">Customer</p>
                <p className="font-semibold">{b.company.name}</p>
                <p className="text-ink-700">
                  CR {b.company.cr}, VAT {b.company.vat}
                </p>
                <p className="text-ink-700">Represented by {b.company.contact}</p>
              </div>
            </div>

            <ol className="mt-8 space-y-6">
              {clauses.map(([h, t], i) => (
                <li key={h} className="grid grid-cols-[28px_1fr] gap-x-2">
                  <span className="text-[15px] font-bold tabular-nums text-ink-400">{i + 1}.</span>
                  <div>
                    <h3 className="text-[16px] font-bold">{h}</h3>
                    <p className="mt-1 max-w-[68ch] font-[450] leading-[1.7] text-ink-700">{t}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-12 grid gap-8 border-t border-ink-200 pt-8 sm:grid-cols-2">
              <div>
                <p className="text-[13px] text-ink-500">For the Owner</p>
                <p className="mt-2 font-sign text-[34px] leading-none text-ink-700">{w.owner.company.split(' ')[0]} Mgmt.</p>
                <p className="mt-2 text-[13px] text-ink-500">Signed on the owner’s template</p>
              </div>
              <div>
                <p className="text-[13px] text-ink-500">For the Customer</p>
                {signed && b.signature ? (
                  <>
                    {b.signature.kind === 'draw' ? <img src={b.signature.value} alt="Customer signature" className="mt-1 h-14" /> : <p className="mt-2 font-sign text-[34px] leading-none text-brand-800">{b.signature.value}</p>}
                    <p className="mt-2 text-[13px] text-ink-500">
                      {b.signature.name}, {fmtDateTime(b.signedAt!)}
                    </p>
                  </>
                ) : (
                  <p className="mt-3 text-[14px] text-ink-400">Awaiting signature</p>
                )}
              </div>
            </div>
          </div>
          {!signed && !readAll && (
            <div className="pointer-events-none absolute inset-x-px bottom-px flex justify-center rounded-b-lg bg-gradient-to-t from-white via-white/90 to-transparent pb-4 pt-16">
              <span className="flex items-center gap-1.5 rounded-full bg-ink-900 px-3.5 py-1.5 text-[13px] font-semibold text-white">
                <ArrowDown className="h-3.5 w-3.5" /> Scroll to the end to sign
              </span>
            </div>
          )}
        </div>

        {/* signing panel */}
        <aside>
          <div className="space-y-5 lg:sticky lg:top-[96px]">
            {signed ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-6">
                <p className="flex items-center gap-2 font-semibold text-emerald-800">
                  <Check className="h-5 w-5" /> Signed {fmtDateTime(b.signedAt!)}
                </p>
                <p className="mt-2 text-[14px] text-emerald-900/80">A copy has been sent to {b.company.email}.</p>
                {b.status === 'signed' && (
                  <Button to={`/bookings/${b.id}/pay`} full size="lg" className="mt-5">
                    Continue to payment
                  </Button>
                )}
              </div>
            ) : (
              <div className={cn('rounded-lg border border-ink-200 bg-white p-6 transition-opacity', !readAll && 'opacity-60')}>
                <h2 className="text-[18px] font-bold">Your signature</h2>
                <p className="mt-1 text-[14px] text-ink-500">Signing as {user?.name ?? b.company.contact} for {b.company.name}.</p>
                <div className="mt-5">
                  <SignaturePad name={user?.name ?? ''} onChange={setSig} />
                </div>
                <label className="mt-5 flex items-start gap-2.5 text-[14px] text-ink-700">
                  <input type="checkbox" disabled={!readAll} checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
                  I have read the agreement and agree to its terms on behalf of {b.company.name}.
                </label>
                <Button full size="lg" className="mt-5" disabled={!readAll || !agree || !sig} loading={signing} onClick={sign}>
                  Sign agreement
                </Button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-ink-500">
                  <Lock className="h-3.5 w-3.5" /> Time, IP address and a document fingerprint are recorded
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
