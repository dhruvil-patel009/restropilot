import * as React from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Bell,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { BUSINESS_INFO } from '@restropilot/config';
import { contactEnquirySchema, normalizeIndianPhoneToE164 } from '@restropilot/validation';
import { Button } from '@restropilot/ui';
import { cn, createClientIdempotencyKey } from '@restropilot/utils';
import { submitPublicLead } from './demoBookingApi';
import { trackPublicEvent } from './publicAnalytics';
import { PUBLIC_MESSAGES } from './publicI18n';
import { usePublicBooking } from './PublicModalContext';
import { PublicShell } from './PublicShell';
import { SCREENSHOT_GALLERY, usePageSeo } from './releaseMetadata';

export function FeaturesPage() {
  usePageSeo(
    'Features — RestroPilot',
    'Complete operational modules in RestroPilot: QR Menu, Waiter PWA, KDS, Smart POS, UPI Billing, Inventory, and BI Reports.',
    '/features'
  );
  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="font-heading text-3xl font-extrabold sm:text-4xl">Platform Modules &amp; Architecture</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          Every module below runs on RestroPilot’s multi-tenant platform backed by PostgreSQL Row-Level Security.
        </p>
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {SCREENSHOT_GALLERY.map((item) => (
            <div key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card">
              <img src={item.src} alt={item.label} loading="lazy" className="h-48 w-full object-cover object-top" />
              <div className="p-5">
                <h2 className="font-heading text-lg font-bold text-foreground">{item.label}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{item.caption}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}

export function HowItWorksPage() {
  usePageSeo(
    'How It Works — RestroPilot',
    'End-to-end restaurant workflow from QR scan to GST settlement and UPI verification.',
    '/how-it-works'
  );
  const flow = [
    ['1. Restaurant Onboarding', 'Super Admin creates the restaurant tenant and invites the Restaurant Admin.'],
    ['2. Menu, Recipes & Tables', 'Admin configures menu items, variants, recipe BOMs, and generates permanent table QR codes.'],
    ['3. Customer QR or Waiter Order', 'Guests scan QR or waiters punch orders from any device in sync.'],
    ['4. KDS & Delivery', 'Kitchen Display tracks prep timers; waiters confirm food delivery to tables.'],
    ['5. GST Billing & Direct UPI QR', 'POS generates finalized GST invoices and displays merchant UPI QR with explicit verification.'],
    ['6. Inventory & BI Analytics', 'Stock is deducted from recipes and reflected across Executive BI reports.'],
  ];
  return (
    <PublicShell>
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="font-heading text-3xl font-extrabold sm:text-4xl">How RestroPilot Works</h1>
        <div className="mt-8 space-y-4">
          {flow.map(([title, desc]) => (
            <div key={title} className="rounded-2xl border border-border bg-card p-6">
              <h2 className="font-heading text-lg font-bold text-foreground">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}

function DownloadsContent() {
  const { openBookingModal } = usePublicBooking();
  const platforms = [
    {
      name: 'Web Application',
      status: 'Live Now',
      desc: 'Access Admin, Waiter, Kitchen Display, and QR Ordering directly in Chrome, Edge, or Safari.',
      action: 'login' as const,
    },
    {
      name: 'Windows Application',
      status: 'Coming Soon',
      desc: 'Desktop POS & thermal KOT/receipt printing companion for Windows 10/11.',
      action: 'notify' as const,
    },
    {
      name: 'Android Application',
      status: 'Coming Soon',
      desc: 'Native Android companion app for owners, managers, waiters, and kitchen staff.',
      action: 'notify' as const,
    },
  ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="font-heading text-3xl font-extrabold sm:text-4xl">Downloads &amp; Platforms</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Run RestroPilot in any modern browser today, or request notification when public Windows and Android installers are published.
        </p>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {platforms.map((p) => (
          <div key={p.name} className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6">
            <div className="space-y-3">
              <span
                className={cn(
                  'inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                  p.status === 'Live Now'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                )}
              >
                {p.status}
              </span>
              <h2 className="font-heading text-xl font-bold text-foreground">{p.name}</h2>
              <p className="text-sm text-muted-foreground">{p.desc}</p>
            </div>

            <div className="mt-6">
              {p.action === 'login' ? (
                <Link to="/login">
                  <Button className="w-full bg-[#FFB800] font-bold text-[#101010] hover:bg-[#E5A600]">
                    Open Web App
                  </Button>
                </Link>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openBookingModal({ mode: 'demo', source: 'Downloads' })}
                  className="w-full gap-2"
                >
                  <Bell className="h-4 w-4 text-[#FFB800]" />
                  <span>Notify Me When Available</span>
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function DownloadsPage() {
  usePageSeo('Downloads — RestroPilot', 'RestroPilot Web, Windows, and Android platform availability.', '/downloads');
  return (
    <PublicShell>
      <DownloadsContent />
    </PublicShell>
  );
}

export function PricingPage() {
  usePageSeo('Pricing & Plans — RestroPilot', 'Starter ₹499/mo and Professional ₹999/mo with 7-day free trial.', '/pricing');
  return (
    <PublicShell>
      <PricingPageInner />
    </PublicShell>
  );
}

function PricingPageInner() {
  const { openBookingModal } = usePublicBooking();
  return (
    <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="font-heading text-3xl font-extrabold sm:text-4xl">Transparent Plans for Every Outlet</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Start with a 7-day free trial. No setup surprises.
      </p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6">
          <div>
            <h2 className="font-heading text-xl font-bold">Starter</h2>
            <p className="mt-2 font-heading text-3xl font-extrabold">₹499 <span className="text-sm font-normal text-muted-foreground">/ month</span></p>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li>• Digital QR menu &amp; table management</li>
              <li>• Order management &amp; billing with UPI QR</li>
              <li>• Daily sales reports</li>
            </ul>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              onClick={() => openBookingModal({ mode: 'trial', plan: 'Starter', source: 'Pricing' })}
              className="bg-[#FFB800] font-bold text-[#101010] hover:bg-[#E5A600]"
            >
              Request 7-Day Free Trial
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => openBookingModal({ mode: 'demo', plan: 'Starter', source: 'Pricing' })}
            >
              Book Free Demo
            </Button>
          </div>
        </div>
        <div className="flex flex-col justify-between rounded-2xl border-2 border-[#FFB800] bg-card p-6">
          <div>
            <span className="inline-block rounded-full bg-[#FFB800]/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-[#FFB800]">
              Recommended for Full-Service Restaurants
            </span>
            <h2 className="mt-2 font-heading text-xl font-bold">Professional</h2>
            <p className="mt-2 font-heading text-3xl font-extrabold">₹999 <span className="text-sm font-normal text-muted-foreground">/ month (₹9,999/year — save ₹1,989)</span></p>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li>• Everything in Starter</li>
              <li>• Waiter application &amp; Kitchen Display (KDS)</li>
              <li>• Inventory tracking &amp; Windows desktop software</li>
            </ul>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              onClick={() => openBookingModal({ mode: 'trial', plan: 'Professional', source: 'Pricing' })}
              className="bg-[#FFB800] font-bold text-[#101010] hover:bg-[#E5A600]"
            >
              Request 7-Day Free Trial
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => openBookingModal({ mode: 'demo', plan: 'Professional', source: 'Pricing' })}
            >
              Book Free Demo
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

const WALKTHROUGH_STEPS = [
  { step: 1, title: 'Scan QR', detail: 'Guest scans Table 8 permanent QR code with their phone camera.' },
  { step: 2, title: 'Browse Menu', detail: 'Digital menu opens in English, Gujarati, or Hindi with zero login.' },
  { step: 3, title: 'Add Items', detail: 'Guest adjusts Paneer Roll & Lime Soda quantities in the sample basket.' },
  { step: 4, title: 'Place Order', detail: 'Order RP-108 is submitted to the table session.' },
  { step: 5, title: 'Waiter Approval', detail: 'Waiter reviews and confirms Table 8 order in Waiter PWA.' },
  { step: 6, title: 'Kitchen Preparation', detail: 'KOT routes to Hot Kitchen & Drinks stations on KDS.' },
  { step: 7, title: 'Order Ready', detail: 'Chef marks KOT Ready; waiter serves Table 8.' },
  { step: 8, title: 'Generate Bill', detail: 'Cashier generates itemised Bill RP-108 with synchronized totals.' },
  { step: 9, title: 'UPI Payment Preview', detail: 'Sample UPI QR displays exact prefilled amount (simulation only).' },
  { step: 10, title: 'Complete Table', detail: 'Cashier verifies payment and marks Table 8 available again.' },
] as const;

function DemoPageInner() {
  const { openBookingModal } = usePublicBooking();
  const [stepIdx, setStepIdx] = React.useState(0);
  const [paneerQty, setPaneerQty] = React.useState(2);
  const [limeQty, setLimeQty] = React.useState(1);
  const [qrUrl, setQrUrl] = React.useState('');

  const total = paneerQty * 180 + limeQty * 60;
  const current = WALKTHROUGH_STEPS[stepIdx] ?? WALKTHROUGH_STEPS[0];

  React.useEffect(() => {
    const sampleText = `DEMO ONLY - RestroPilot Sample Bill RP-108 - Total INR ${total}`;
    void QRCode.toDataURL(sampleText, { width: 130, margin: 1 }).then(setQrUrl);
  }, [total]);

  React.useEffect(() => {
    if (stepIdx === WALKTHROUGH_STEPS.length - 1) {
      trackPublicEvent('interactive_demo_completed', { source: 'Interactive Demo' });
    }
  }, [stepIdx]);

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-block rounded-full bg-[#FFB800]/15 px-3 py-1 text-xs font-bold text-amber-700 dark:text-[#FFB800]">
            ISOLATED INTERACTIVE DEMO · SAMPLE DATA ONLY
          </span>
          <h1 className="mt-2 font-heading text-3xl font-extrabold">
            10-Step Restaurant Walkthrough
          </h1>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setStepIdx(0);
            setPaneerQty(2);
            setLimeQty(1);
          }}
          className="gap-1.5"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Demo
        </Button>
      </div>

      {/* Progress */}
      <div className="mt-6 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>Step {current.step} of {WALKTHROUGH_STEPS.length}: {current.title}</span>
          <span>{Math.round(((stepIdx + 1) / WALKTHROUGH_STEPS.length) * 100)}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-[#FFB800] transition-all duration-300"
            style={{ width: `${((stepIdx + 1) / WALKTHROUGH_STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Left Step Controls */}
        <div className="space-y-4 rounded-2xl border border-border bg-card p-6 lg:col-span-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#FFB800]">
            Step {current.step} — {current.title}
          </p>
          <p className="text-base font-semibold text-foreground">{current.detail}</p>

          <div className="space-y-2 pt-2">
            <p className="text-xs font-bold text-muted-foreground">Adjust Sample Order Quantities:</p>
            <div className="flex items-center justify-between rounded-xl border bg-background p-3 text-sm">
              <span>Paneer Roll (₹180)</span>
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setPaneerQty((q) => Math.max(0, q - 1))}>-</Button>
                <span className="w-6 text-center font-bold">{paneerQty}</span>
                <Button type="button" size="sm" variant="outline" onClick={() => setPaneerQty((q) => q + 1)}>+</Button>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-xl border bg-background p-3 text-sm">
              <span>Lime Soda (₹60)</span>
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setLimeQty((q) => Math.max(0, q - 1))}>-</Button>
                <span className="w-6 text-center font-bold">{limeQty}</span>
                <Button type="button" size="sm" variant="outline" onClick={() => setLimeQty((q) => q + 1)}>+</Button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3">
            <Button
              type="button"
              variant="outline"
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="gap-1"
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <Button
              type="button"
              disabled={stepIdx === WALKTHROUGH_STEPS.length - 1}
              onClick={() => setStepIdx((i) => Math.min(WALKTHROUGH_STEPS.length - 1, i + 1))}
              className="gap-1 bg-[#FFB800] font-bold text-[#101010] hover:bg-[#E5A600]"
            >
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Right Synchronized Invoice & Sample QR */}
        <div className="rounded-2xl border border-border bg-card p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Synchronized Demo Bill · RP-108
              </p>
              <h2 className="font-heading text-lg font-extrabold">Saffron Kitchen · Table 8</h2>
            </div>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
              {current.title}
            </span>
          </div>

          <div className="divide-y divide-border/60 py-3 text-sm">
            <div className="flex justify-between py-2">
              <span>{paneerQty} × Paneer Roll</span>
              <span className="font-bold">₹{paneerQty * 180}</span>
            </div>
            <div className="flex justify-between py-2">
              <span>{limeQty} × Lime Soda</span>
              <span className="font-bold">₹{limeQty * 60}</span>
            </div>
            <div className="flex justify-between py-3 text-base font-extrabold">
              <span>Synchronized Total</span>
              <span>₹{total}</span>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-4 rounded-xl bg-muted/40 p-4">
            {qrUrl ? (
              <img src={qrUrl} alt="Sample non-payable demo QR" className="h-24 w-24 rounded-lg border bg-white p-1" />
            ) : null}
            <div className="space-y-1 text-xs">
              <p className="font-bold text-foreground">Sample QR Preview (₹{total})</p>
              <p className="text-muted-foreground">
                Demo simulation only — cannot initiate real payments or collect UPI PINs.
              </p>
            </div>
          </div>

          {stepIdx === WALKTHROUGH_STEPS.length - 1 ? (
            <div className="mt-6 rounded-xl border border-[#FFB800]/40 bg-[#FFB800]/10 p-4 text-center">
              <p className="font-heading text-sm font-bold">
                Ready to experience RestroPilot for your restaurant?
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-3">
                <Button
                  type="button"
                  onClick={() => openBookingModal({ mode: 'demo', source: 'Interactive Demo' })}
                  className="bg-[#FFB800] font-bold text-[#101010] hover:bg-[#E5A600]"
                >
                  Book Free Demo
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openBookingModal({ mode: 'trial', source: 'Interactive Demo' })}
                >
                  Request 7-Day Free Trial
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function DemoPage() {
  usePageSeo('Interactive Demo — RestroPilot', '10-step interactive restaurant walkthrough.', '/demo');
  return (
    <PublicShell>
      <DemoPageInner />
    </PublicShell>
  );
}

export function AboutPage() {
  usePageSeo('About RestroPilot', 'Built by Dhruvil Patel — One Platform. Complete Control.', '/about');
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl space-y-5 px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="font-heading text-3xl font-extrabold">About RestroPilot</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          RestroPilot (<strong className="text-foreground">One Platform. Complete Control.</strong>) is built by <strong className="text-foreground">{BUSINESS_INFO.developerName}</strong> to help Indian restaurants, cafés, cloud kitchens, and food courts unify QR ordering, table management, kitchen operations, inventory, and UPI billing.
        </p>
        <div className="space-y-2 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" /> Security-First Multi-Tenant Architecture
          </p>
          <p>
            Built with PostgreSQL Row-Level Security (RLS), PKCE authentication, server-side pricing, and strict tenant isolation.
          </p>
        </div>
      </section>
    </PublicShell>
  );
}

function ContactPageInner() {
  const { language, openBookingModal } = usePublicBooking();
  const t = PUBLIC_MESSAGES[language];
  const [idempotencyKey, setIdempotencyKey] = React.useState(() => createClientIdempotencyKey('enq'));
  const [fullName, setFullName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [restaurantName, setRestaurantName] = React.useState('');
  const [enquiryType, setEnquiryType] = React.useState('Product Information');
  const [message, setMessage] = React.useState('');
  const [consentAccepted, setConsentAccepted] = React.useState(false);
  const [website, setWebsite] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const normalizedPhone = normalizeIndianPhoneToE164(phone) ?? phone;
    const parsed = contactEnquirySchema.safeParse({
      idempotencyKey,
      requestType: 'CONTACT_ENQUIRY',
      fullName,
      phone: normalizedPhone,
      email,
      restaurantName: restaurantName || 'General Enquiry',
      enquiryType,
      message,
      consentAccepted,
      source: 'contact-page',
      website,
    });

    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Please check the form fields');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitPublicLead({
        ...parsed.data,
        message: `[${enquiryType}] ${parsed.data.message}`,
      });
      setSubmittedRef(res.bookingReference);
      setIdempotencyKey(createClientIdempotencyKey('enq'));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send enquiry');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-6xl space-y-10 px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="font-heading text-3xl font-extrabold sm:text-4xl">{t.contactHeading}</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">{t.contactSubheading}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <a
          href={BUSINESS_INFO.telHref}
          onClick={() => trackPublicEvent('call_clicked', { source: 'Contact Page' })}
          className="rounded-2xl border border-border bg-card p-5 transition-colors hover:border-[#FFB800]"
        >
          <Phone className="h-5 w-5 text-[#FFB800]" />
          <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">CALL US</p>
          <p className="mt-1 font-heading text-sm font-bold">{BUSINESS_INFO.phone}</p>
        </a>

        <a
          href={BUSINESS_INFO.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackPublicEvent('whatsapp_clicked', { source: 'Contact Page' })}
          className="rounded-2xl border border-border bg-card p-5 transition-colors hover:border-[#16A34A]"
        >
          <MessageCircle className="h-5 w-5 text-[#16A34A]" />
          <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">WHATSAPP</p>
          <p className="mt-1 font-heading text-sm font-bold">Chat with RestroPilot</p>
        </a>

        <a
          href={BUSINESS_INFO.mailtoHref}
          className="rounded-2xl border border-border bg-card p-5 transition-colors hover:border-[#FFB800]"
        >
          <Mail className="h-5 w-5 text-[#FFB800]" />
          <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">EMAIL</p>
          <p className="mt-1 break-all font-heading text-sm font-bold">{BUSINESS_INFO.email}</p>
        </a>

        <button
          type="button"
          onClick={() => openBookingModal({ mode: 'demo', source: 'Contact Page' })}
          className="rounded-2xl border border-border bg-card p-5 text-left transition-colors hover:border-[#FFB800]"
        >
          <Calendar className="h-5 w-5 text-[#FFB800]" />
          <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">BOOK A DEMO</p>
          <p className="mt-1 font-heading text-sm font-bold">Schedule a personalized walkthrough</p>
        </button>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
        {submittedRef ? (
          <div className="space-y-3 py-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#16A34A]" />
            <h2 className="font-heading text-xl font-extrabold">Enquiry Received!</h2>
            <p className="text-sm text-muted-foreground">
              Reference ID: <strong className="font-mono text-foreground">{submittedRef}</strong>
            </p>
            <Button type="button" variant="outline" onClick={() => setSubmittedRef(null)}>
              Send Another Enquiry
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <h2 className="font-heading text-xl font-bold">Send an Enquiry</h2>
            <input type="text" className="hidden" tabIndex={-1} value={website} onChange={(e) => setWebsite(e.target.value)} />
            {errorMsg ? (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                {errorMsg}
              </div>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Full Name *</label>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm" />
              </div>
              <div>
                <label className="text-xs font-semibold">Mobile Number (+91) *</label>
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm" />
              </div>
              <div>
                <label className="text-xs font-semibold">Email (Optional)</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm" />
              </div>
              <div>
                <label className="text-xs font-semibold">Restaurant Name</label>
                <input value={restaurantName} onChange={(e) => setRestaurantName(e.target.value)} className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Enquiry Type</label>
                <select value={enquiryType} onChange={(e) => setEnquiryType(e.target.value)} className="mt-1 h-10 w-full rounded-xl border bg-card px-3 text-sm text-foreground">
                  {['Product Information', 'Pricing', 'Live Demo', 'Free Trial', 'Technical Support', 'Other'].map((et) => (
                    <option key={et} value={et} className="bg-card text-foreground">{et}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Message *</label>
                <textarea required rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} className="mt-1 w-full rounded-xl border bg-background p-3 text-sm" />
              </div>
            </div>
            <label className="flex cursor-pointer items-start gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={consentAccepted} onChange={(e) => setConsentAccepted(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#FFB800]" />
              <span>I agree to be contacted by RestroPilot regarding my enquiry and acknowledge the <Link to="/privacy" className="underline">Privacy Policy</Link>.</span>
            </label>
            <Button type="submit" disabled={submitting} className="h-11 bg-[#FFB800] px-6 font-extrabold text-[#101010] hover:bg-[#E5A600]">
              {submitting ? 'Sending...' : 'Submit Enquiry'}
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}

export function ContactPage() {
  usePageSeo('Contact & Support — RestroPilot', 'Call, WhatsApp, or email RestroPilot.', '/contact');
  return (
    <PublicShell>
      <ContactPageInner />
    </PublicShell>
  );
}

export function PrivacyPage() {
  usePageSeo('Privacy Policy — RestroPilot', 'RestroPilot privacy and data handling practices.', '/privacy');
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl space-y-5 px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="font-heading text-3xl font-extrabold">Privacy Policy</h1>
        <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
          <p>
            <strong className="text-foreground">1. Information Collected:</strong> When you book a live demo, request a 7-day free trial, or submit a contact enquiry, we collect your name, restaurant name, mobile number, optional email address, city, business type, and enquiry notes.
          </p>
          <p>
            <strong className="text-foreground">2. Purpose of Collection:</strong> This information is used solely to schedule your demonstration, provision your trial workspace, or respond to support requests. We do not sell customer data.
          </p>
          <p>
            <strong className="text-foreground">3. Restaurant &amp; Diner Data:</strong> Restaurant operational data is isolated per tenant using PostgreSQL Row-Level Security. Anonymous QR diners are not required to register accounts to browse menus or place table orders.
          </p>
          <p>
            <strong className="text-foreground">4. Third-Party Providers:</strong> Infrastructure and database services are hosted on Supabase; email notifications (when enabled) are dispatched through configured transactional email providers.
          </p>
          <p>
            <strong className="text-foreground">5. Privacy Requests:</strong> For data access, correction, or deletion requests, email <strong>{BUSINESS_INFO.email}</strong> or call <strong>{BUSINESS_INFO.phone}</strong>.
          </p>
        </div>
      </section>
    </PublicShell>
  );
}

export function TermsPage() {
  usePageSeo('Terms & Conditions — RestroPilot', 'RestroPilot subscription, trial, and operational terms.', '/terms');
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl space-y-5 px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="font-heading text-3xl font-extrabold">Terms &amp; Conditions</h1>
        <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
          <p>
            <strong className="text-foreground">1. Service &amp; Account Access:</strong> RestroPilot provides multi-tenant restaurant management software. Restaurant owners are responsible for staff role assignments and account security.
          </p>
          <p>
            <strong className="text-foreground">2. 7-Day Free Trial:</strong> Trial workspaces are activated by the RestroPilot team upon review. Customers are not automatically charged when a trial expires.
          </p>
          <p>
            <strong className="text-foreground">3. Billing &amp; UPI Responsibilities:</strong> Restaurants remain solely responsible for verifying Direct UPI payment receipts, GST classifications, and statutory tax filings.
          </p>
          <p>
            <strong className="text-foreground">4. Contact:</strong> Questions regarding these terms may be sent to <strong>{BUSINESS_INFO.email}</strong> or <strong>{BUSINESS_INFO.phone}</strong>.
          </p>
        </div>
      </section>
    </PublicShell>
  );
}

export function RefundPolicyPage() {
  usePageSeo('Refund & Cancellation Policy — RestroPilot', 'RestroPilot trial cancellation and subscription policy.', '/refund-policy');
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl space-y-5 px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="font-heading text-3xl font-extrabold">Refund &amp; Cancellation Policy</h1>
        <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
          <p>
            <strong className="text-foreground">1. Free Trial:</strong> The 7-day free trial requires no upfront payment and may be cancelled at any time before activating a paid subscription.
          </p>
          <p>
            <strong className="text-foreground">2. Subscription Cancellation:</strong> You may request subscription cancellation prior to your next billing cycle by contacting <strong>{BUSINESS_INFO.email}</strong> or <strong>{BUSINESS_INFO.phone}</strong>.
          </p>
          <p>
            <strong className="text-foreground">3. Data Access:</strong> Restaurant data is not automatically deleted immediately upon trial expiration; export assistance is available upon request.
          </p>
        </div>
      </section>
    </PublicShell>
  );
}

export function ChangelogPage() {
  usePageSeo('Changelog — RestroPilot', 'RestroPilot Official Beta milestones.', '/changelog');
  const entries = [
    'Official Beta: Live Demo Booking System, 7-Day Free Trial workflow, Super Admin Lead Pipeline & Calendar, Synchronized Interactive Demo, and EN/GU/HI public website.',
    'V1.0.0 Foundations: Smart POS, GST Billing, Direct UPI QR, KDS, Waiter PWA, Inventory & Recipes, BI Analytics, Windows Desktop, and Android APK.',
  ];
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl space-y-5 px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="font-heading text-3xl font-extrabold">Release Changelog</h1>
        <ul className="space-y-3">
          {entries.map((e) => (
            <li key={e} className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
              {e}
            </li>
          ))}
        </ul>
      </section>
    </PublicShell>
  );
}
