import { CalendarPlus, Check, Clock, CreditCard, Download, FileSignature, FileText, MessageSquare, PackageX, Phone, Printer, Receipt, RotateCcw, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BookingSummaryCard, ExtendModal, JourneySteps, PriceSummary, Timeline, journeyIndex } from '../components/booking';
import { Button, EmptyState, Logo, Modal, StatusBadge } from '../components/ui';
import { findWarehouse } from '../data/warehouses';
import { daysBetween, fmtDate, fmtDateTime, sar, today } from '../lib/format';
import { displayStatus } from '../lib/pricing';
import { simulate } from '../services/api';
import { toast, useApp } from '../store';
import type { Booking } from '../types';

export default function BookingDetail() {
  const { id = '' } = useParams();
  const b = useApp((s) => s.bookings.find((x) => x.id === id));
  if (!b)
    return (
      <div className="container-x py-16">
        <EmptyState icon={PackageX} title="Booking not found" body="It may belong to another account. Open My bookings to see all of yours." action={<Button to="/bookings">My bookings</Button>} />
      </div>
    );
  return <Detail b={b} />;
}

function Detail({ b }: { b: Booking }) {
  const [params, setParams] = useSearchParams();
  const w = findWarehouse(b.warehouseId)!;
  const status = displayStatus(b);
  const [extend, setExtend] = useState(false);
  const [receipt, setReceipt] = useState(false);
  const [contact, setContact] = useState(false);
  const isNew = params.get('new') === '1';

  return (
    <div className="container-x pb-24">
      <nav className="flex items-center gap-1.5 pt-8 text-[13px] text-ink-500">
        <Link to="/bookings" className="hover:text-ink-900">
          My bookings
        </Link>
        <span>/</span>
        <span className="text-ink-900">{b.ref}</span>
      </nav>

      {isNew && (
        <div className="mt-5 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-5 py-4 text-emerald-900">
          <Check className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">Request sent to {w.owner.company}</p>
            <p className="text-[14px] text-emerald-800">We’ll notify you as soon as they reply. They usually respond {w.owner.responseTime}.</p>
          </div>
          <button onClick={() => setParams({}, { replace: true })} aria-label="Dismiss" className="text-emerald-700 hover:text-emerald-900">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mt-5 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="semi-wide text-[30px] font-extrabold leading-tight sm:text-[38px]">Booking {b.ref}</h1>
            <StatusBadge status={status} />
          </div>
          <p className="mt-1.5 text-[15px] text-ink-500">Requested {fmtDateTime(b.createdAt)}</p>
        </div>
      </div>

      {status !== 'rejected' && status !== 'cancelled' && (
        <div className="mt-6">
          <JourneySteps current={journeyIndex(b)} />
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <NextAction b={b} onExtend={() => setExtend(true)} onReceipt={() => setReceipt(true)} />

          <section className="rounded-lg border border-ink-200 bg-white p-6">
            <h2 className="text-[18px] font-bold">Progress</h2>
            <div className="mt-5">
              <Timeline b={b} />
            </div>
          </section>

          <section className="rounded-lg border border-ink-200 bg-white p-6">
            <h2 className="text-[18px] font-bold">Documents</h2>
            <ul className="mt-4 divide-y divide-ink-200">
              <DocRow icon={FileSignature} title="Rental agreement" sub={b.signedAt ? `Signed ${fmtDate(b.signedAt)}` : 'Available after the owner approves'} to={b.signedAt || b.status === 'approved' ? `/bookings/${b.id}/agreement` : undefined} label={b.signedAt ? 'View' : 'Sign'} />
              <DocRow icon={Receipt} title="Payment receipt and VAT invoice" sub={b.paidAt ? `Paid ${fmtDate(b.paidAt)}` : 'Available after payment'} onClick={b.paidAt ? () => setReceipt(true) : undefined} label="View" />
              {w.licences.slice(0, 2).map((l) => (
                <DocRow key={l} icon={FileText} title={l} sub={`${w.owner.company}, verified by Salogi`} onClick={() => toast('Download started', `${l}.pdf`, 'info')} label="Download" />
              ))}
            </ul>
          </section>
        </div>

        <aside className="space-y-6">
          <BookingSummaryCard b={b} />
          <div className="rounded-lg border border-ink-200 bg-white p-6">
            <h2 className="text-[16px] font-bold">Price</h2>
            <div className="mt-4">
              <PriceSummary p={b.pricing} compact />
            </div>
            {b.extensions.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-ink-200 pt-4 text-[14px]">
                {b.extensions.map((e) => (
                  <p key={e.id} className="flex justify-between gap-4 text-ink-500">
                    <span>
                      Extension, {fmtDate(e.fromDate, false)} to {fmtDate(e.toDate)}
                    </span>
                    <span className="shrink-0 font-semibold text-ink-900 tabular-nums">{sar(e.amount, { decimals: true })}</span>
                  </p>
                ))}
                <p className="flex justify-between border-t border-ink-200 pt-3 font-semibold">
                  Total paid <span className="tabular-nums">{sar(b.pricing.total + b.extensions.reduce((a, e) => a + e.amount, 0), { decimals: true })}</span>
                </p>
              </div>
            )}
          </div>
          <div className="rounded-lg border border-ink-200 bg-white p-6">
            <p className="font-semibold">{w.owner.company}</p>
            <p className="text-[14px] text-ink-500">Warehouse owner</p>
            <Button variant="secondary" full className="mt-4" icon={MessageSquare} onClick={() => setContact(true)}>
              Message owner
            </Button>
          </div>
        </aside>
      </div>

      <ExtendModal b={b} open={extend} onClose={() => setExtend(false)} />
      <ReceiptModal b={b} open={receipt} onClose={() => setReceipt(false)} />
      <ContactModal b={b} open={contact} onClose={() => setContact(false)} />
    </div>
  );
}

function DocRow({ icon: I, title, sub, to, onClick, label }: { icon: typeof FileText; title: string; sub: string; to?: string; onClick?: () => void; label: string }) {
  const enabled = !!to || !!onClick;
  return (
    <li className="flex items-center gap-4 py-3.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-ink-50 text-ink-500">
        <I className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{title}</p>
        <p className="text-[13px] text-ink-500">{sub}</p>
      </div>
      {enabled &&
        (to ? (
          <Link to={to} className="text-[14px] font-semibold text-brand-600 hover:text-brand-800">
            {label}
          </Link>
        ) : (
          <button onClick={onClick} className="text-[14px] font-semibold text-brand-600 hover:text-brand-800">
            {label}
          </button>
        ))}
    </li>
  );
}

/* The single card that tells the customer what to do now. */
function NextAction({ b, onExtend, onReceipt }: { b: Booking; onExtend: () => void; onReceipt: () => void }) {
  const { approveBooking, rejectBooking, cancelBooking } = useApp();
  const navigate = useNavigate();
  const w = findWarehouse(b.warehouseId)!;
  const status = displayStatus(b);
  const [busy, setBusy] = useState<'' | 'approve' | 'reject'>('');
  const [confirmCancel, setConfirmCancel] = useState(false);

  const shell = (tone: string, children: React.ReactNode) => <section className={`rounded-lg p-6 sm:p-7 ${tone}`}>{children}</section>;

  if (status === 'pending')
    return shell(
      'border border-amber-200 bg-amber-50',
      <>
        <div className="flex items-start gap-4">
          <Clock className="mt-1 h-6 w-6 shrink-0 text-amber-600" />
          <div>
            <h2 className="text-[20px] font-bold">Waiting for {w.owner.company}</h2>
            <p className="mt-1 max-w-[56ch] text-[15px] text-ink-700">They’re checking your goods and the space. Most owners reply {w.owner.responseTime}. We’ll notify you as soon as they do.</p>
          </div>
        </div>
        <div className="mt-6 rounded-md border border-dashed border-amber-300 bg-white/60 p-4">
          <p className="text-[13px] font-semibold text-amber-800">Demo controls: act as the warehouse owner</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="brand"
              icon={ThumbsUp}
              loading={busy === 'approve'}
              onClick={async () => {
                setBusy('approve');
                await simulate(true, 800);
                approveBooking(b.id);
                toast('Booking approved', 'Next, sign your rental agreement.');
                setBusy('');
              }}
            >
              Approve request
            </Button>
            <Button
              size="sm"
              variant="danger"
              icon={ThumbsDown}
              loading={busy === 'reject'}
              onClick={async () => {
                setBusy('reject');
                await simulate(true, 800);
                rejectBooking(b.id, 'The chilled zone is reserved for an existing customer on these dates.');
                toast('Booking declined', 'You can search for similar space.', 'error');
                setBusy('');
              }}
            >
              Decline request
            </Button>
          </div>
        </div>
        <button onClick={() => setConfirmCancel(true)} className="mt-5 text-[14px] font-semibold text-ink-500 hover:text-rose-600">
          Cancel this request
        </button>
        <Modal open={confirmCancel} onClose={() => setConfirmCancel(false)} title="Cancel request?">
          <p className="text-[15px] text-ink-700">The owner will stop reviewing {b.ref}. You haven’t been charged, so there’s nothing to refund.</p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmCancel(false)}>
              Keep request
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                cancelBooking(b.id);
                setConfirmCancel(false);
                toast('Request cancelled', b.ref, 'info');
              }}
            >
              Cancel request
            </Button>
          </div>
        </Modal>
      </>,
    );

  if (status === 'approved')
    return shell(
      'bg-brand-600 text-white',
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[20px] font-bold">Approved. Sign your agreement.</h2>
          <p className="mt-1 max-w-[50ch] text-[15px] text-white/80">{w.owner.company} has reserved your space. Sign the agreement, then pay to confirm the booking.</p>
        </div>
        <Button to={`/bookings/${b.id}/agreement`} size="lg" icon={FileSignature} className="shrink-0">
          Review and sign
        </Button>
      </div>,
    );

  if (status === 'signed')
    return shell(
      'bg-brand-600 text-white',
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[20px] font-bold">Agreement signed. Pay to confirm.</h2>
          <p className="mt-1 max-w-[50ch] text-[15px] text-white/80">Pay the full rental of {sar(b.pricing.total, { decimals: true })} in advance. Your space is confirmed the moment payment goes through.</p>
        </div>
        <Button to={`/bookings/${b.id}/pay`} size="lg" icon={CreditCard} className="shrink-0">
          Pay {sar(b.pricing.total)}
        </Button>
      </div>,
    );

  if (status === 'upcoming' || status === 'active') {
    const days = status === 'active' ? daysBetween(today(), b.endDate) : daysBetween(today(), b.startDate);
    return shell(
      'border border-ink-200 bg-white',
      <>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[14px] text-ink-500">{status === 'active' ? 'Rental ends in' : 'Move-in in'}</p>
            <p className="wide mt-1 text-[48px] font-black leading-none tabular-nums">
              {days} <span className="text-[20px] font-semibold text-ink-500">day{days === 1 ? '' : 's'}</span>
            </p>
            <p className="mt-2 text-[15px] text-ink-500">{status === 'active' ? `Space reserved until ${fmtDate(b.endDate)}` : `Space allocated from ${fmtDate(b.startDate)}`}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="brand" icon={CalendarPlus} onClick={onExtend}>
              Extend rental
            </Button>
            <Button variant="secondary" icon={Receipt} onClick={onReceipt}>
              Receipt
            </Button>
          </div>
        </div>
        {status === 'active' && (
          <div className="mt-6">
            <div className="h-2 overflow-hidden rounded-full bg-ink-100">
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.min(100, Math.round((daysBetween(b.startDate, today()) / Math.max(1, daysBetween(b.startDate, b.endDate))) * 100))}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between text-[12px] text-ink-500">
              <span>{fmtDate(b.startDate)}</span>
              <span>{fmtDate(b.endDate)}</span>
            </div>
          </div>
        )}
      </>,
    );
  }

  if (status === 'completed')
    return shell(
      'border border-ink-200 bg-white',
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[20px] font-bold">Rental completed</h2>
          <p className="mt-1 text-[15px] text-ink-500">The space was released on {fmtDate(b.endDate)}. Need it again?</p>
        </div>
        <Button variant="brand" icon={RotateCcw} onClick={() => navigate(`/warehouses/${w.id}?capacity=${b.capacity}`)}>
          Book again
        </Button>
      </div>,
    );

  return shell(
    'border border-rose-200 bg-rose-50',
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-[20px] font-bold">{status === 'rejected' ? `${w.owner.company} can’t take this booking` : 'Request cancelled'}</h2>
        <p className="mt-1 max-w-[56ch] text-[15px] text-ink-700">{b.rejectionReason ?? 'You cancelled this request. Nothing was charged.'}</p>
      </div>
      <Button variant="brand" onClick={() => navigate(`/search?city=${w.city}&capacity=${b.capacity}&start=${b.startDate}&end=${b.endDate}`)}>
        Find similar space
      </Button>
    </div>,
  );
}

function ReceiptModal({ b, open, onClose }: { b: Booking; open: boolean; onClose: () => void }) {
  const w = findWarehouse(b.warehouseId)!;
  const user = useApp((s) => s.user);
  return (
    <Modal open={open} onClose={onClose} title="Receipt and VAT invoice" size="lg">
      <div id="print-area" className="rounded-md border border-ink-200 p-6">
        <div className="flex items-start justify-between">
          <Logo />
          <div className="text-right text-[13px] text-ink-500">
            <p className="font-semibold text-ink-900">Tax invoice</p>
            <p>INV-{b.ref.replace('SLG-', '')}</p>
            <p>{b.paidAt && fmtDate(b.paidAt)}</p>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-6 text-[14px]">
          <div>
            <p className="text-ink-500">Billed to</p>
            <p className="font-semibold">{b.company.name}</p>
            <p>VAT {b.company.vat}</p>
            <p>{user?.address}</p>
          </div>
          <div>
            <p className="text-ink-500">Space</p>
            <p className="font-semibold">{w.name}</p>
            <p>
              {fmtDate(b.startDate)} to {fmtDate(b.endDate)}
            </p>
            <p>Paid by {b.paymentMethod}</p>
          </div>
        </div>
        <div className="mt-6 border-t border-ink-200 pt-4">
          <PriceSummary p={b.pricing} compact />
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
          Print
        </Button>
        <Button variant="brand" icon={Download} onClick={() => toast('Download started', `Invoice INV-${b.ref.replace('SLG-', '')}.pdf`, 'info')}>
          Download PDF
        </Button>
      </div>
    </Modal>
  );
}

function ContactModal({ b, open, onClose }: { b: Booking; open: boolean; onClose: () => void }) {
  const w = findWarehouse(b.warehouseId)!;
  const [msg, setMsg] = useState('');
  return (
    <Modal open={open} onClose={onClose} title={`Message ${w.owner.company}`}>
      <p className="text-[14px] text-ink-500">About booking {b.ref}. Replies arrive in your notifications and by email.</p>
      <textarea className="input mt-4 min-h-[120px]" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="For example: can we deliver on Saturday morning?" />
      <div className="mt-5 flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-[13px] text-ink-500">
          <Phone className="h-3.5 w-3.5" /> Phone shared after confirmation
        </span>
        <Button
          variant="brand"
          disabled={msg.trim().length < 3}
          onClick={() => {
            toast('Message sent', `${w.owner.company} usually replies ${w.owner.responseTime}.`);
            setMsg('');
            onClose();
          }}
        >
          Send message
        </Button>
      </div>
    </Modal>
  );
}
