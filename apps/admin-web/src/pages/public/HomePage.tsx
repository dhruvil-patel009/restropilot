import * as React from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  CreditCard,
  Globe,
  MessageCircle,
  Minus,
  Play,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Store,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { BUSINESS_INFO, buildWhatsAppUrl } from '@restropilot/config';
import { Button } from '@restropilot/ui';
import { cn } from '@restropilot/utils';
import { PublicShell } from './PublicShell';
import { usePublicBooking } from './PublicModalContext';
import { type SCREENSHOT_GALLERY, usePageSeo } from './releaseMetadata';

type ModuleTabId = 'qr-menu' | 'table-orders' | 'kitchen' | 'pos-billing' | 'inventory' | 'reports';

interface ModuleTabConfig {
  id: ModuleTabId;
  label: string;
  eyebrow: string;
  title: string;
  description: string;
  tip: string;
  ctaLabel: string;
  ctaTo: string;
  icon: React.ComponentType<{ className?: string }>;
  screenshotId: (typeof SCREENSHOT_GALLERY)[number]['id'];
}

const MODULE_TABS: readonly ModuleTabConfig[] = [
  {
    id: 'qr-menu',
    label: 'QR Menu',
    eyebrow: 'QR MENU',
    title: 'Order at the table',
    description:
      'Guests scan a table code, browse dishes and send their order straight to the team. Waiters can take orders too.',
    tip: 'Adjust the quantities to see the basket total change.',
    ctaLabel: 'Try the full order flow',
    ctaTo: '/demo',
    icon: QrCode,
    screenshotId: 'qr',
  },
  {
    id: 'table-orders',
    label: 'Table Orders',
    eyebrow: 'TABLE ORDERS',
    title: 'See which tables need you',
    description:
      'Track occupied tables and follow each order from the dining room to the kitchen.',
    tip: 'Select any table to check its status and next task.',
    ctaLabel: 'Try the full order flow',
    ctaTo: '/demo',
    icon: UtensilsCrossed,
    screenshotId: 'mobile',
  },
  {
    id: 'kitchen',
    label: 'Kitchen',
    eyebrow: 'KITCHEN',
    title: 'Keep tickets in order',
    description:
      'Give the kitchen a clear list of dishes and quantities. Waiters can follow progress and mark dishes served.',
    tip: 'Mark the ticket ready, then serve it to Table 8.',
    ctaLabel: 'Try the full order flow',
    ctaTo: '/demo',
    icon: ChefHat,
    screenshotId: 'kds',
  },
  {
    id: 'pos-billing',
    label: 'POS & Billing',
    eyebrow: 'POS & BILLING',
    title: 'Bring the bill to the table',
    description:
      'Create an itemised bill and a payment QR with the total filled in. Staff verify the transfer before closing the order.',
    tip: 'Open the invoice to change the quantity and see the QR update.',
    ctaLabel: 'Try the full order flow',
    ctaTo: '/demo',
    icon: CreditCard,
    screenshotId: 'pos',
  },
  {
    id: 'inventory',
    label: 'Inventory',
    eyebrow: 'INVENTORY',
    title: 'Plan your next restock',
    description:
      'Check ingredient levels before service and spot supplies that have fallen below the reorder threshold.',
    tip: 'Record a delivery and check the new stock level.',
    ctaLabel: 'Try the full order flow',
    ctaTo: '/demo',
    icon: Boxes,
    screenshotId: 'desktop',
  },
  {
    id: 'reports',
    label: 'Reports',
    eyebrow: 'REPORTS',
    title: 'Close the day with confidence',
    description:
      'Review recorded payments by method and compare the cash total with the till.',
    tip: 'Switch between today and the last 7 days to compare sales.',
    ctaLabel: 'Try the full order flow',
    ctaTo: '/demo',
    icon: BarChart3,
    screenshotId: 'executive',
  },
];

const SAMPLE_MENU_ITEMS = [
  {
    id: 'paneer-roll',
    name: 'Paneer roll',
    tag: 'Veg · Popular',
    price: 180,
    defaultQty: 2,
    imageUrl: '/images/sample-paneer-roll.jpg',
  },
  {
    id: 'lime-soda',
    name: 'Lime soda',
    tag: 'Beverage',
    price: 60,
    defaultQty: 1,
    imageUrl: '/images/sample-lime-soda.jpg',
  },
  {
    id: 'masala-dosa',
    name: 'Masala dosa',
    tag: 'Veg · Classic',
    price: 140,
    defaultQty: 0,
    imageUrl: '/images/sample-masala-dosa.jpg',
  },
] as const;

const SAMPLE_TABLES = [
  { id: 't3', name: 'Table 3', status: 'Available', tone: 'green', detail: 'Ready for walk-in guests' },
  { id: 't4', name: 'Table 4', status: 'Ordered', tone: 'neutral', detail: '4 guests · Order RP-105 in kitchen' },
  { id: 't5', name: 'Table 5', status: 'Bill ready', tone: 'neutral', detail: '3 guests · Awaiting UPI verification' },
  { id: 't6', name: 'Table 6', status: 'Available', tone: 'green', detail: 'Cleaned and ready to seat' },
  { id: 't7', name: 'Table 7', status: 'Served', tone: 'neutral', detail: '2 guests · Dining in progress' },
  { id: 't8', name: 'Table 8', status: 'Ordered', tone: 'amber', detail: '2 guests · Preparing order RP-108' },
] as const;

type FaqCategory =
  | 'All'
  | 'Getting started'
  | 'Orders & kitchen'
  | 'Billing & UPI'
  | 'Plans & pricing'
  | 'Support & Setup';

const FAQ_CATEGORIES: readonly FaqCategory[] = [
  'All',
  'Getting started',
  'Orders & kitchen',
  'Billing & UPI',
  'Plans & pricing',
  'Support & Setup',
];

const FAQS_BY_CATEGORY: Record<Exclude<FaqCategory, 'All'>, readonly { q: string; a: string }[]> = {
  'Getting started': [
    {
      q: 'How long is the 7-day free trial?',
      a: 'Every new restaurant gets a full 7-day free trial managed through Super Admin so you can test QR ordering, KDS, and billing on your own menu and tables before committing.',
    },
    {
      q: 'What do I need before my first order?',
      a: 'Add your restaurant profile, configure your menu categories and dishes, create your dining tables (which generates permanent QR codes), and add your merchant UPI ID in settings.',
    },
    {
      q: 'Which devices can my team use?',
      a: 'RestroPilot runs in any modern web browser, with Windows Desktop Installer and Android APK builds coming soon.',
    },
    {
      q: 'How quickly can we go live?',
      a: 'Most single-outlet restaurants and cafés go live within 30 to 60 minutes after a live demo and menu import.',
    },
  ],
  'Orders & kitchen': [
    {
      q: 'Do guests need to download an app or create an account?',
      a: 'No. Guests scan the table QR code in any mobile browser to view the menu, switch languages (English, Hindi, Gujarati), place orders, call a waiter, or request the bill.',
    },
    {
      q: 'Can waiters approve QR orders before they reach the kitchen?',
      a: 'Yes. You can enable waiter approval per restaurant so customer QR orders wait for quick one-tap confirmation before routing to KDS stations.',
    },
    {
      q: 'Can we manage multiple kitchen stations (Tandoor, Bar, Chinese)?',
      a: 'Yes. Menu items can be routed to specific kitchen stations so each station sees only the KOT items it needs to prepare.',
    },
    {
      q: 'Does it work for takeaway and counter-service outlets?',
      a: 'Yes. You can run pure takeaway/counter mode without table numbers, or mix dine-in tables and takeaway orders in one POS.',
    },
  ],
  'Billing & UPI': [
    {
      q: 'Does RestroPilot charge any commission on UPI payments?',
      a: 'No. Direct merchant UPI QRs pay straight into your restaurant’s existing bank/merchant UPI ID with 0% gateway commission. Cashiers verify receipt before closing the table.',
    },
    {
      q: 'Are GST breakdowns and thermal receipts supported?',
      a: 'Yes. Finalized invoices include CGST/SGST/IGST breakdowns, round-off, invoice numbers, and both 80mm thermal and A4 PDF receipt previews.',
    },
    {
      q: 'Can we split bills or apply discounts?',
      a: 'Yes. Cashiers can apply item or bill-level discounts, handle partial cash + UPI payments, and print itemized tax invoices.',
    },
    {
      q: 'How does the pre-filled UPI QR work?',
      a: 'Each invoice embeds your merchant UPI ID and the exact final payable amount into a standard UPI QR so guests do not have to type the amount manually.',
    },
  ],
  'Plans & pricing': [
    {
      q: 'Can I switch between monthly and yearly billing?',
      a: 'Yes. The Professional plan offers ₹999/month or ₹9,999/year (saving ₹1,989). Pilot onboarding and plan changes are managed cleanly via Super Admin.',
    },
    {
      q: 'Can we manage multiple outlets under one account?',
      a: 'Yes. Multi-tenant RBAC and PostgreSQL Row Level Security isolate each outlet’s data while letting owners and managers switch workspaces from the top bar.',
    },
    {
      q: 'Are there any hidden setup or per-order fees?',
      a: 'No. You pay only your flat monthly or annual subscription fee—zero per-order commissions and zero UPI transaction markups.',
    },
    {
      q: 'What happens after the 7-day free trial ends?',
      a: 'Your data stays safe. Our team helps you activate your chosen plan (Starter or Professional) without losing your menu, tables, or order history.',
    },
  ],
  'Support & Setup': [
    {
      q: 'Is Gujarati and Hindi support available for onboarding?',
      a: 'Yes! Our team provides live onboarding demos and support in Gujarati, Hindi, and English.',
    },
    {
      q: 'Do you help upload our existing menu?',
      a: 'Yes. During your onboarding or trial setup, we help you structure categories, prices, and GST slabs quickly.',
    },
    {
      q: 'How can I contact support during peak hours?',
      a: `You can call or WhatsApp us directly at ${BUSINESS_INFO.phone} or email ${BUSINESS_INFO.email}.`,
    },
    {
      q: 'Is our restaurant data secure and backed up?',
      a: 'Yes. All restaurant records are protected with Supabase PostgreSQL Row Level Security (RLS) so each restaurant’s data is strictly isolated.',
    },
  ],
};

const PLAN_COMPARISON = [
  { feature: 'QR Digital Menu & Self-Ordering', starter: true, pro: true },
  { feature: 'Direct Merchant UPI QR (0% Fee)', starter: true, pro: true },
  { feature: 'GST Tax Invoices & Receipts', starter: true, pro: true },
  { feature: 'Waiter PWA & Kitchen Display (KDS)', starter: false, pro: true },
  { feature: 'Inventory, FEFO Batches & Recipes', starter: false, pro: true },
  { feature: 'Windows Desktop App + Thermal Print', starter: false, pro: true },
  { feature: 'BI Analytics & Custom Exports', starter: false, pro: true },
] as const;

export function HomePage() {
  return (
    <PublicShell>
      <HomePageInner />
    </PublicShell>
  );
}

function HomePageInner() {
  usePageSeo(
    'RestroPilot — One Platform. Complete Control.',
    'Manage QR ordering, table service, kitchen operations, inventory and UPI billing from one connected platform built for Indian restaurants.',
    '/'
  );

  const { openBookingModal, openVideoTour } = usePublicBooking();

  const [activeTab, setActiveTab] = React.useState<ModuleTabId>('qr-menu');
  const [previewShot, setPreviewShot] = React.useState<'exec' | 'pos' | 'kds' | 'qr'>('exec');
  const [basket, setBasket] = React.useState<Record<string, number>>({
    'paneer-roll': 2,
    'lime-soda': 1,
    'masala-dosa': 0,
  });
  const [selectedTableId, setSelectedTableId] = React.useState<string>('t8');
  const [kitchenReady, setKitchenReady] = React.useState(false);
  const [limesStock, setLimesStock] = React.useState(6);
  const [reportRange, setReportRange] = React.useState<'today' | '7d'>('today');
  const [invoiceQrDataUrl, setInvoiceQrDataUrl] = React.useState<string>('');
  const [yearlyBilling, setYearlyBilling] = React.useState(false);
  const [showCompare, setShowCompare] = React.useState(false);
  const [faqCategory, setFaqCategory] = React.useState<FaqCategory>('All');
  const [faqSearch, setFaqSearch] = React.useState('');
  const [openFaqIndex, setOpenFaqIndex] = React.useState<number>(0);

  const currentTab = MODULE_TABS.find((t) => t.id === activeTab) ?? MODULE_TABS[0]!;
  const selectedSampleTable =
    SAMPLE_TABLES.find((tb) => tb.id === selectedTableId) ?? SAMPLE_TABLES[5]!;

  const basketCount = Object.values(basket).reduce((sum, q) => sum + q, 0);
  const basketTotal = SAMPLE_MENU_ITEMS.reduce(
    (sum, item) => sum + (basket[item.id] ?? 0) * item.price,
    0
  );

  const invoiceLimeQty = basket['lime-soda'] ?? 1;
  const setInvoiceLimeQty = (updater: number | ((prev: number) => number)) => {
    setBasket((prev) => {
      const current = prev['lime-soda'] ?? 1;
      const next = typeof updater === 'function' ? updater(current) : updater;
      return {
        ...prev,
        'lime-soda': Math.max(1, Math.min(20, next)),
      };
    });
  };
  const invoiceTotal = (basket['paneer-roll'] ?? 2) * 180 + invoiceLimeQty * 60 + (basket['masala-dosa'] ?? 0) * 140;

  React.useEffect(() => {
    const upiUri = `upi://pay?pa=demo.saffron@okaxis&pn=Saffron%20Kitchen&am=${invoiceTotal.toFixed(2)}&cu=INR&tn=Sample%20Bill%20RP-108`;
    let cancelled = false;
    void QRCode.toDataURL(upiUri, {
      width: 140,
      margin: 1,
      color: { dark: '#18181B', light: '#FFFFFF' },
    }).then((url) => {
      if (!cancelled) setInvoiceQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [invoiceTotal]);

  const updateBasketQty = (id: string, delta: number) => {
    setBasket((prev) => ({
      ...prev,
      [id]: Math.max(0, Math.min(20, (prev[id] ?? 0) + delta)),
    }));
  };

  const allFaqs = React.useMemo(
    () =>
      (Object.keys(FAQS_BY_CATEGORY) as Exclude<FaqCategory, 'All'>[]).flatMap((cat) =>
        FAQS_BY_CATEGORY[cat].map((item) => ({ ...item, category: cat }))
      ),
    []
  );

  const faqsForCategory = React.useMemo(() => {
    const base =
      faqCategory === 'All'
        ? allFaqs
        : FAQS_BY_CATEGORY[faqCategory].map((item) => ({ ...item, category: faqCategory }));
    const query = faqSearch.trim().toLowerCase();
    if (!query) return base;
    return base.filter(
      (f) => f.q.toLowerCase().includes(query) || f.a.toLowerCase().includes(query)
    );
  }, [allFaqs, faqCategory, faqSearch]);

  return (
    <div className="font-['DM_Sans',sans-serif]">
      {/* 1. HERO SECTION — Warm Dark Charcoal + Golden Amber + Editorial Photo */}
      <section id="home" className="relative overflow-hidden bg-[#0E0D0A] text-white">
        {/* Background photo on the right with warm charcoal gradient fade on left */}
        <div className="pointer-events-none absolute inset-0">
          <img
            src="/images/hero-restaurateur.jpg"
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover object-right opacity-85"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, #0E0D0A 0%, rgba(14,13,10,0.95) 42%, rgba(14,13,10,0.68) 68%, rgba(14,13,10,0.28) 100%)',
            }}
          />
          <div
            className="absolute -left-24 top-1/4 h-72 w-72 rounded-full blur-3xl"
            style={{ background: 'rgba(251, 191, 36, 0.10)' }}
          />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FFB800]/35 bg-[#FFB800]/10 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#FFB800]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>NOW LIVE — OFFICIAL BETA</span>
            </div>

            <h1 className="mt-5 font-heading text-4xl font-extrabold leading-[1.06] tracking-tight sm:text-5xl lg:text-6xl">
              <span className="block text-white">One Platform.</span>
              <span className="block text-[#FFB800]">Complete Control.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-300 sm:text-lg">
              Manage QR ordering, table service, kitchen operations, inventory and UPI billing from one connected platform built for Indian restaurants.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                type="button"
                size="lg"
                onClick={() => openBookingModal({ mode: 'demo', source: 'Hero' })}
                className="h-12 rounded-xl bg-[#FFB800] px-6 font-bold text-[#101010] shadow-lg transition-all hover:bg-[#F59E0B]"
              >
                Book Free Demo
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() => openBookingModal({ mode: 'trial', source: 'Hero' })}
                className="h-12 rounded-xl border-white/25 bg-white/5 px-5 font-semibold text-white backdrop-blur-sm hover:bg-white/15 hover:text-white"
              >
                Start 7-Day Free Trial
              </Button>
              <button
                type="button"
                onClick={() => openVideoTour('Hero')}
                className="inline-flex h-12 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-zinc-200 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Play className="h-4 w-4 text-[#FFB800]" aria-hidden="true" />
                <span>Watch Product Tour</span>
              </button>
            </div>

            {/* Summary Strip */}
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/10 pt-6 text-xs font-medium text-zinc-300 sm:text-sm">
              <span className="inline-flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-[#FFB800]" aria-hidden="true" />
                Starting at ₹499/month
              </span>
              <span className="hidden text-white/20 sm:inline">|</span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                7-Day Free Trial
              </span>
              <span className="hidden text-white/20 sm:inline">|</span>
              <span className="inline-flex items-center gap-2">
                <Globe className="h-4 w-4 text-[#FFB800]" aria-hidden="true" />
                Web Live · Windows &amp; Android (Upcoming)
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 1B. EXECUTIVE DASHBOARD & LIVE PLATFORM SHOWCASE */}
      <section className="border-b border-zinc-200 bg-[#FAFAF8] py-14 dark:border-zinc-800 dark:bg-[#121212] sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-amber-700 dark:text-[#FFB800]">
                REAL-TIME OPERATIONS
              </p>
              <h2 className="mt-1 font-heading text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white sm:text-3xl lg:text-4xl">
                Built for speed during peak dinner rush
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
                Switch between live screens below to see how your floor, kitchen, cashier, and guests stay synchronized in real time.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button
                type="button"
                size="sm"
                onClick={() => openBookingModal({ mode: 'demo', source: 'Interactive Demo' })}
                className="h-10 rounded-xl bg-[#FFB800] px-4 font-bold text-[#101010] shadow-sm hover:bg-[#F59E0B]"
              >
                Schedule Live Walkthrough
              </Button>
              <Link to="/demo">
                <Button type="button" size="sm" variant="outline" className="h-10 rounded-xl px-4">
                  Interactive Sandbox
                </Button>
              </Link>
            </div>
          </div>

          {/* Interactive 4-Screen Switcher */}
          <div className="mt-8 flex flex-wrap gap-2">
            {(
              [
                {
                  id: 'exec',
                  label: 'Executive Dashboard',
                  src: '/images/screenshots/executive-dashboard.png',
                  url: 'restropilot-admin.vercel.app/dashboard',
                  alt: 'RestroPilot Executive Dashboard showing live tables, orders, and revenue',
                },
                {
                  id: 'pos',
                  label: 'Smart POS & UPI Billing',
                  src: '/images/screenshots/smart-pos.png',
                  url: 'restropilot-admin.vercel.app/billing/pos',
                  alt: 'RestroPilot Smart POS and Direct UPI Billing screen',
                },
                {
                  id: 'kds',
                  label: 'Kitchen Display (KDS)',
                  src: '/images/screenshots/kitchen-kds.png',
                  url: 'restropilot-kitchen.vercel.app/kds',
                  alt: 'RestroPilot Kitchen Display System showing live KOT tickets',
                },
                {
                  id: 'qr',
                  label: 'Customer QR Menu',
                  src: '/images/screenshots/customer-qr.png',
                  url: 'restropilot-customer.vercel.app/menu',
                  alt: 'RestroPilot Customer QR Digital Menu on mobile',
                },
              ] as const
            ).map((shot) => {
              const active = previewShot === shot.id;
              return (
                <button
                  key={shot.id}
                  type="button"
                  onClick={() => setPreviewShot(shot.id)}
                  className={cn(
                    'rounded-full px-4 py-2 text-xs font-bold transition-all',
                    active
                      ? 'bg-[#101010] text-[#FFB800] shadow-sm dark:bg-[#FFB800] dark:text-[#101010]'
                      : 'border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#1B1B1B] dark:text-zinc-300'
                  )}
                >
                  {shot.label}
                </button>
              );
            })}
          </div>

          {/* Browser Window Showcase Frame */}
          {(() => {
            const shotMap = {
              exec: {
                src: '/images/screenshots/executive-dashboard.png',
                url: 'restropilot-admin.vercel.app/dashboard',
                alt: 'RestroPilot Executive Dashboard showing live tables, orders, and revenue',
              },
              pos: {
                src: '/images/screenshots/smart-pos.png',
                url: 'restropilot-admin.vercel.app/billing/pos',
                alt: 'RestroPilot Smart POS and Direct UPI Billing screen',
              },
              kds: {
                src: '/images/screenshots/kitchen-kds.png',
                url: 'restropilot-kitchen.vercel.app/kds',
                alt: 'RestroPilot Kitchen Display System showing live KOT tickets',
              },
              qr: {
                src: '/images/screenshots/customer-qr.png',
                url: 'restropilot-customer.vercel.app/menu',
                alt: 'RestroPilot Customer QR Digital Menu on mobile',
              },
            } as const;
            const currentShot = shotMap[previewShot];
            return (
              <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#1B1B1B]">
                <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-100/90 px-4 py-2.5 dark:border-zinc-800 dark:bg-[#161616]">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  </div>
                  <div className="rounded-md border border-zinc-200 bg-white px-3 py-0.5 font-mono text-[11px] text-zinc-500 dark:border-zinc-700 dark:bg-[#101010] dark:text-zinc-400">
                    {currentShot.url}
                  </div>
                  <div className="hidden items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 sm:flex">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                    Live Sync
                  </div>
                </div>
                <div className="bg-zinc-950/5 p-0 dark:bg-black/40">
                  {previewShot === 'qr' ? (
                    <div className="flex flex-col items-center justify-center bg-gradient-to-b from-zinc-900 to-zinc-950 px-4 py-8">
                      <div className="w-full max-w-[320px] overflow-hidden rounded-[2rem] border-[6px] border-zinc-800 bg-black shadow-2xl">
                        <img
                          src={currentShot.src}
                          alt={currentShot.alt}
                          className="h-auto w-full object-contain"
                        />
                      </div>
                      <p className="mt-3 text-xs font-medium text-zinc-400">
                        Mobile-first Customer QR Menu · No app download required
                      </p>
                    </div>
                  ) : (
                    <img
                      src={currentShot.src}
                      alt={currentShot.alt}
                      className="max-h-[560px] w-full object-contain object-top"
                    />
                  )}
                </div>
              </div>
            );
          })()}

          {/* Operational Speed Metrics */}
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              { stat: '< 1 sec', label: 'Real-time order sync across Table, Waiter & KDS' },
              { stat: '0% Fee', label: 'Direct merchant UPI QR straight to your bank' },
              { stat: 'EN · GU · HI', label: 'Multilingual guest menu & staff onboarding' },
            ].map((item) => (
              <div
                key={item.stat}
                className="flex items-center gap-3.5 rounded-2xl border border-zinc-200 bg-white px-4 py-3.5 shadow-sm dark:border-zinc-800 dark:bg-[#1B1B1B]"
              >
                <span className="shrink-0 whitespace-nowrap rounded-xl bg-[#FFB800]/15 px-3 py-1.5 font-heading text-sm font-extrabold text-amber-800 dark:text-[#FFB800]">
                  {item.stat}
                </span>
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. INTERACTIVE MODULES SECTION — Crisp White */}
      <section id="modules" className="bg-white py-16 text-zinc-900 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {/* 6-Tab Centered Icon Bar */}
          <div
            role="tablist"
            aria-label="RestroPilot Modules"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
          >
            {MODULE_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex flex-col items-center justify-center gap-2.5 rounded-2xl border px-3 py-4 text-xs font-bold transition-all sm:text-sm',
                    active
                      ? 'border-[#FBBF24] bg-[#FAF7EE] text-zinc-950 shadow-sm'
                      : 'border-transparent bg-white text-zinc-700 hover:border-zinc-200 hover:bg-zinc-50'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-xl transition-colors',
                      active ? 'bg-[#FBBF24] text-zinc-950' : 'bg-[#FEF3C7] text-amber-800'
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* 2-Column Module Content */}
          <div className="mt-14 grid items-center gap-10 lg:grid-cols-12">
            {/* Left Info */}
            <div className="space-y-5 lg:col-span-5">
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-amber-700">
                {currentTab.eyebrow}
              </p>
              <h2 className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-zinc-950 sm:text-4xl">
                {currentTab.title}
              </h2>
              <p className="text-base leading-relaxed text-zinc-600">
                {currentTab.description}
              </p>

              <div className="border-l-2 border-[#FBBF24] pl-3.5 text-xs font-medium text-zinc-700">
                {currentTab.tip}
              </div>

              <div className="pt-2">
                <Link to={currentTab.ctaTo}>
                  <Button className="h-11 rounded-xl bg-zinc-950 px-5 font-semibold text-white hover:bg-zinc-800">
                    {currentTab.ctaLabel}
                  </Button>
                </Link>
              </div>
            </div>

            {/* Right Interactive Preview Card */}
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_20px_50px_-15px_rgba(0,0,0,0.12)]">
                {/* Unified Dark Card Header */}
                <div className="flex items-center justify-between bg-[#14120E] px-5 py-3.5 text-white">
                  <span className="font-heading text-sm font-extrabold text-[#FBBF24]">
                    RestroPilot
                  </span>
                  <span className="text-xs font-medium text-zinc-300">
                    Sample · {currentTab.label}
                  </span>
                </div>

                {/* Tab 1: QR Menu */}
                {activeTab === 'qr-menu' ? (
                  <div className="p-5 sm:p-6">
                    <div className="mb-4 space-y-2">
                      <h3 className="font-heading text-lg font-extrabold text-zinc-950">
                        Table 8 · Digital menu
                      </h3>
                      <div className="flex items-center gap-2 text-xs font-bold text-zinc-800">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-800 text-[11px] font-extrabold text-amber-300">
                          S
                        </span>
                        <span>Saffron Kitchen</span>
                      </div>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-3">
                      {SAMPLE_MENU_ITEMS.map((item) => {
                        const qty = basket[item.id] ?? 0;
                        return (
                          <div key={item.id} className="space-y-2">
                            <div className="aspect-[4/3] overflow-hidden rounded-xl bg-zinc-100">
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div>
                              <p className="font-heading text-sm font-bold text-zinc-950">
                                {item.name}
                              </p>
                              <p className="text-xs text-zinc-500">₹{item.price}</p>
                            </div>
                            <div className="flex items-center gap-2 pt-0.5">
                              <button
                                type="button"
                                aria-label={`Decrease ${item.name} quantity`}
                                onClick={() => updateBasketQty(item.id, -1)}
                                className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FEF3C7] text-zinc-900 hover:bg-[#FDE68A]"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-4 text-center text-xs font-bold text-zinc-900">
                                {qty}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase ${item.name} quantity`}
                                onClick={() => updateBasketQty(item.id, 1)}
                                className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FEF3C7] text-zinc-900 hover:bg-[#FDE68A]"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-zinc-100 pt-4 text-sm">
                      <span className="text-zinc-600">
                        Basket · {basketCount} item{basketCount === 1 ? '' : 's'}
                      </span>
                      <span className="font-heading text-base font-extrabold text-zinc-950">
                        ₹{basketTotal}
                      </span>
                    </div>
                  </div>
                ) : null}

                {/* Tab 2: Table Orders */}
                {activeTab === 'table-orders' ? (
                  <div className="p-5 sm:p-6">
                    <h3 className="mb-4 font-heading text-lg font-extrabold text-zinc-950">
                      Main dining room
                    </h3>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {SAMPLE_TABLES.map((tb) => {
                        const isSelected = tb.id === selectedTableId;
                        return (
                          <button
                            key={tb.id}
                            type="button"
                            onClick={() => setSelectedTableId(tb.id)}
                            className={cn(
                              'rounded-xl border p-3.5 text-center transition-all',
                              isSelected
                                ? 'border-[#FBBF24] bg-[#FEF3C7]/60 ring-1 ring-[#FBBF24]'
                                : tb.tone === 'green'
                                  ? 'border-transparent bg-emerald-50 hover:border-emerald-200'
                                  : 'border-transparent bg-zinc-100/80 hover:border-zinc-200'
                            )}
                          >
                            <p className="font-heading text-sm font-bold text-zinc-950">{tb.name}</p>
                            <p className="mt-0.5 text-xs text-zinc-600">{tb.status}</p>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-5 space-y-1 border-t border-zinc-100 pt-4 text-xs">
                      <div className="flex items-center justify-between font-bold text-zinc-950">
                        <span>{selectedSampleTable.name}</span>
                        <span>{selectedSampleTable.status}</span>
                      </div>
                      <p className="text-zinc-600">{selectedSampleTable.detail}</p>
                    </div>
                  </div>
                ) : null}

                {/* Tab 3: Kitchen */}
                {activeTab === 'kitchen' ? (
                  <div className="p-5 sm:p-6">
                    <h3 className="mb-4 font-heading text-lg font-extrabold text-zinc-950">
                      Kitchen ticket · Table 8
                    </h3>
                    <div
                      className={cn(
                        'rounded-xl border-t-4 p-4 transition-colors',
                        kitchenReady
                          ? 'border-emerald-500 bg-emerald-50/70'
                          : 'border-[#FBBF24] bg-[#FEF3C7]/55'
                      )}
                    >
                      <p className="text-sm font-bold text-zinc-950">
                        RP-108 · {kitchenReady ? 'Ready to serve' : 'Preparing'}
                      </p>
                      <div className="mt-3 divide-y divide-zinc-200/70 border-t border-zinc-200/70 text-xs">
                        <div className="flex items-center justify-between py-2.5">
                          <span className="text-zinc-800">2 × Paneer roll</span>
                          <span className="font-bold text-zinc-950">Hot kitchen</span>
                        </div>
                        <div className="flex items-center justify-between py-2.5">
                          <span className="text-zinc-800">1 × Lime soda</span>
                          <span className="font-bold text-zinc-950">Drinks</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4">
                      <Button
                        type="button"
                        onClick={() => setKitchenReady((r) => !r)}
                        className={cn(
                          'rounded-xl px-5 font-bold',
                          kitchenReady
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-[#FBBF24] text-zinc-950 hover:bg-[#F59E0B]'
                        )}
                      >
                        {kitchenReady ? 'Served · Reset ticket' : 'Mark ready'}
                      </Button>
                    </div>
                  </div>
                ) : null}

                {/* Tab 4: POS & Billing */}
                {activeTab === 'pos-billing' ? (
                  <div className="p-5 sm:p-6">
                    <h3 className="font-heading text-lg font-extrabold text-zinc-950">
                      Bill RP-108
                    </h3>
                    <div className="mt-2 flex items-center gap-2 text-xs font-bold text-zinc-800">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-800 text-[11px] font-extrabold text-amber-300">
                        S
                      </span>
                      <span>Saffron Kitchen</span>
                    </div>

                    <div className="mt-4 divide-y divide-dashed divide-zinc-200 border-t border-dashed border-zinc-200 text-xs">
                      <div className="flex items-center justify-between py-3">
                        <span className="text-zinc-700">2 × Paneer roll</span>
                        <span className="font-semibold text-zinc-950">₹360</span>
                      </div>
                      <div className="flex items-center justify-between py-3">
                        <span className="text-zinc-700">1 × Lime soda</span>
                        <span className="font-semibold text-zinc-950">₹60</span>
                      </div>
                      <div className="flex items-center justify-between py-3.5 text-sm font-extrabold text-zinc-950">
                        <span>Total due</span>
                        <span>₹420</span>
                      </div>
                    </div>

                    <a href="#billing" className="mt-2 inline-block">
                      <Button className="rounded-xl bg-zinc-950 px-5 font-bold text-white hover:bg-zinc-800">
                        Open QR invoice
                      </Button>
                    </a>
                  </div>
                ) : null}

                {/* Tab 5: Inventory */}
                {activeTab === 'inventory' ? (
                  <div className="p-5 sm:p-6">
                    <h3 className="mb-3 font-heading text-lg font-extrabold text-zinc-950">
                      Stock on hand
                    </h3>
                    <div className="divide-y divide-zinc-100 text-xs">
                      <div className="flex items-center justify-between py-3">
                        <span className="text-zinc-700">Paneer · 4.5 kg</span>
                        <span className="font-bold text-zinc-950">In stock</span>
                      </div>
                      <div className="flex items-center justify-between py-3">
                        <span className="text-zinc-700">Limes · {limesStock} left</span>
                        <span
                          className={cn(
                            'font-bold',
                            limesStock < 10 ? 'text-amber-700' : 'text-emerald-700'
                          )}
                        >
                          {limesStock < 10 ? 'Low stock' : 'In stock'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-3">
                        <span className="text-zinc-700">Flour · 12 kg</span>
                        <span className="font-bold text-zinc-950">In stock</span>
                      </div>
                    </div>
                    <p className="mt-3 text-xs text-zinc-500">
                      Reorder when fewer than 10 limes remain.
                    </p>
                    <div className="mt-4">
                      <Button
                        type="button"
                        onClick={() => setLimesStock((c) => (c < 10 ? c + 24 : 6))}
                        className="rounded-xl bg-[#FBBF24] px-5 font-bold text-zinc-950 hover:bg-[#F59E0B]"
                      >
                        {limesStock < 10 ? 'Receive 24 limes' : 'Reset stock demo'}
                      </Button>
                    </div>
                  </div>
                ) : null}

                {/* Tab 6: Reports */}
                {activeTab === 'reports' ? (
                  <div className="p-5 sm:p-6">
                    <h3 className="font-heading text-lg font-extrabold text-zinc-950">
                      Sales summary
                    </h3>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setReportRange('today')}
                        className={cn(
                          'rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors',
                          reportRange === 'today'
                            ? 'bg-[#FBBF24] text-zinc-950'
                            : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                        )}
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportRange('7d')}
                        className={cn(
                          'rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors',
                          reportRange === '7d'
                            ? 'bg-[#FBBF24] text-zinc-950'
                            : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                        )}
                      >
                        Last 7 days
                      </button>
                    </div>

                    <div className="mt-5 flex items-center gap-5">
                      {/* Donut chart */}
                      <svg viewBox="0 0 36 36" className="h-20 w-20 shrink-0 -rotate-90">
                        <circle
                          cx="18"
                          cy="18"
                          r="14"
                          fill="none"
                          stroke="#18181B"
                          strokeWidth="4.5"
                        />
                        <circle
                          cx="18"
                          cy="18"
                          r="14"
                          fill="none"
                          stroke="#FBBF24"
                          strokeWidth="4.5"
                          strokeDasharray={reportRange === 'today' ? '53.6 88' : '56.3 88'}
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="space-y-0.5">
                        <p className="text-xs text-zinc-500">
                          {reportRange === 'today' ? '42 orders' : '284 orders'}
                        </p>
                        <p className="font-heading text-2xl font-extrabold text-zinc-950">
                          {reportRange === 'today' ? '₹18,420' : '₹1,26,840'}
                        </p>
                        <p className="text-xs font-semibold text-zinc-700">
                          {reportRange === 'today' ? 'UPI 61% · Cash 39%' : 'UPI 64% · Cash 36%'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 divide-y divide-zinc-100 border-t border-zinc-100 text-xs">
                      <div className="flex items-center justify-between py-2.5">
                        <span className="text-zinc-600">Cash</span>
                        <span className="font-bold text-zinc-950">
                          {reportRange === 'today' ? '₹7,200' : '₹45,660'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-2.5">
                        <span className="text-zinc-600">UPI</span>
                        <span className="font-bold text-zinc-950">
                          {reportRange === 'today' ? '₹11,220' : '₹81,180'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-2.5">
                        <span className="text-zinc-600">Average bill</span>
                        <span className="font-bold text-zinc-950">
                          {reportRange === 'today' ? '₹439' : '₹447'}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. DIRECT UPI BILLING & LIVE INVOICE QR — Warm Dark Charcoal */}
      <section id="billing" className="relative overflow-hidden bg-[#0E0D0A] py-16 text-white sm:py-24">
        <div
          className="pointer-events-none absolute right-0 top-1/3 h-80 w-80 rounded-full blur-3xl"
          style={{ background: 'rgba(251, 191, 36, 0.08)' }}
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Left Steps */}
            <div className="space-y-6 lg:col-span-6">
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#FBBF24]">
                UPI BILLING
              </p>
              <h2 className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                <span className="block text-white">Scan the bill.</span>
                <span className="block text-[#FBBF24]">The amount is ready.</span>
              </h2>
              <p className="max-w-lg text-sm leading-relaxed text-zinc-300 sm:text-base">
                Each finalized bill generates its own merchant UPI QR code with the exact amount prefilled—with 0% payment gateway fees.
              </p>

              <div className="space-y-4 pt-2">
                {[
                  {
                    step: '1',
                    title: 'Scan the invoice QR',
                    desc: 'Open the scanner in any UPI app (GPay, PhonePe, Paytm, BHIM).',
                  },
                  {
                    step: '2',
                    title: 'Check the restaurant and total',
                    desc: 'Confirm that the merchant payee name and invoice amount match.',
                  },
                  {
                    step: '3',
                    title: 'Approve in your UPI app',
                    desc: 'Enter your UPI PIN only inside your UPI app. Cashier verifies receipt before closing the table.',
                  },
                ].map((s) => (
                  <div key={s.step} className="flex items-start gap-3.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FBBF24]/15 text-xs font-extrabold text-[#FBBF24] ring-1 ring-[#FBBF24]/40">
                      {s.step}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-white">{s.title}</h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <p className="border-t border-white/10 pt-4 text-xs text-zinc-400">
                Try changing the Lime soda quantity on the sample bill to see the QR code &amp; total update live.
              </p>
            </div>

            {/* Right Interactive Sample Invoice Card */}
            <div className="lg:col-span-6">
              <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-zinc-900 shadow-2xl">
                <div className="flex items-start justify-between border-b border-zinc-100 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-800 font-heading text-base font-extrabold text-amber-300">
                      S
                    </span>
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-widest text-amber-700">
                        SAMPLE INVOICE
                      </p>
                      <h3 className="mt-0.5 font-heading text-lg font-extrabold text-zinc-950">
                        Saffron Kitchen
                      </h3>
                    </div>
                  </div>
                  <span className="rounded-lg bg-zinc-100 px-2.5 py-1 font-mono text-xs font-bold text-zinc-700">
                    RP-108
                  </span>
                </div>
                <p className="border-b border-zinc-100 py-2 text-xs text-zinc-500">
                  Table 8 · Dine-in · Prices include tax
                </p>

                <div className="space-y-3 border-b border-zinc-100 py-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-zinc-800">Paneer roll</span>
                    <span className="text-xs text-zinc-500">2 × ₹180</span>
                    <span className="font-bold text-zinc-950">₹360</span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-zinc-800">Lime soda</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Decrease lime soda quantity"
                        onClick={() => setInvoiceLimeQty((q) => Math.max(0, q - 1))}
                        className="flex h-6 w-6 items-center justify-center rounded bg-[#FEF3C7] text-zinc-900 hover:bg-[#FDE68A]"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center text-xs font-bold">{invoiceLimeQty}</span>
                      <button
                        type="button"
                        aria-label="Increase lime soda quantity"
                        onClick={() => setInvoiceLimeQty((q) => Math.min(10, q + 1))}
                        className="flex h-6 w-6 items-center justify-center rounded bg-[#FEF3C7] text-zinc-900 hover:bg-[#FDE68A]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="font-bold text-zinc-950">₹{invoiceLimeQty * 60}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between py-4">
                  <span className="text-sm font-bold text-zinc-700">Total due</span>
                  <span className="font-heading text-2xl font-extrabold text-zinc-950">
                    ₹{invoiceTotal}
                  </span>
                </div>

                <div className="flex items-center gap-4 rounded-xl bg-[#FAF7EE] p-3.5">
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1.5">
                    {invoiceQrDataUrl ? (
                      <img
                        src={invoiceQrDataUrl}
                        alt={`Demo UPI QR for ₹${invoiceTotal}`}
                        className="h-full w-full"
                      />
                    ) : (
                      <QrCode className="h-10 w-10 text-zinc-400" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="font-heading text-sm font-bold text-zinc-900">
                      Scan to see the total
                    </p>
                    <p className="text-xs text-zinc-600">
                      Demo QR only · No payment or PIN collected here.
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-center text-[11px] font-medium text-zinc-400">
                  Powered by <strong className="text-zinc-700">RestroPilot</strong>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. OUR STORY & WATCH THE TOUR — Warm Cream */}
      <section id="story" className="bg-[#FAF7EE] py-16 text-zinc-900 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Left Watch the Tour Card */}
            <div className="lg:col-span-6">
              <button
                type="button"
                onClick={() => openVideoTour('Interactive Demo')}
                className="group relative block w-full overflow-hidden rounded-2xl bg-[#0E0D0A] text-left shadow-xl"
              >
                <img
                  src="/images/hero-restaurateur.jpg"
                  alt="Watch the RestroPilot tour"
                  className="h-64 w-full object-cover object-center opacity-80 transition-transform duration-500 group-hover:scale-105 sm:h-72"
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#FFB800] bg-black/50 text-[#FFB800] shadow-lg transition-transform group-hover:scale-110">
                    <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
                  </span>
                  <span className="mt-3 font-heading text-sm font-bold text-white">
                    Watch Product Tour · Interactive Walkthrough
                  </span>
                </div>
              </button>
            </div>

            {/* Right Story Narrative */}
            <div className="space-y-4 lg:col-span-6">
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-amber-700">
                OUR STORY
              </p>
              <h2 className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-zinc-950 sm:text-4xl">
                Why choose RestroPilot?
              </h2>
              <p className="text-base leading-relaxed text-zinc-600">
                A guest adds a dish. The waiter tells the kitchen, but the bill is already printed. Who updates the cashier?
              </p>
              <p className="text-base leading-relaxed text-zinc-600">
                <strong>Dhruvil Patel</strong> built RestroPilot around moments like this. The idea is simple. Give the waiter, kitchen and cashier one order they can follow from the first scan to the final bill.
              </p>
              <div className="pt-2">
                <Button
                  type="button"
                  onClick={() => openBookingModal({ mode: 'demo', source: 'Hero' })}
                  className="rounded-xl bg-[#101010] px-5 font-bold text-white hover:bg-zinc-800"
                >
                  Book Free Live Demo
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4B. HOW IT WORKS + COMPARISON + BUSINESS TYPES */}
      <section id="how-it-works" className="border-b border-zinc-200 bg-white py-16 text-zinc-900 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-amber-600">
              HOW IT WORKS
            </p>
            <h2 className="mt-2 font-heading text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl">
              One connected flow from table to profit
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Guest scans table QR',
                desc: 'Guests browse your photo menu in English, Hindi, or Gujarati and place orders—no app download.',
              },
              {
                step: '02',
                title: 'Waiter & Kitchen sync',
                desc: 'Waiters approve or add items; KDS displays station-wise KOT tickets instantly.',
              },
              {
                step: '03',
                title: 'UPI QR & GST billing',
                desc: 'Cashier prints itemized GST bill with pre-filled 0%-commission merchant UPI QR.',
              },
              {
                step: '04',
                title: 'Inventory & daily reports',
                desc: 'Stock deducts automatically by recipe while owners monitor live sales & wastage.',
              },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-zinc-200 bg-[#FAFAF8] p-6">
                <span className="inline-flex rounded-lg bg-[#FFB800]/20 px-2.5 py-1 font-mono text-xs font-extrabold text-amber-900">
                  STEP {item.step}
                </span>
                <h3 className="mt-4 font-heading text-lg font-extrabold text-zinc-950">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Traditional vs RestroPilot */}
          <div className="mt-16 grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-6">
              <h3 className="font-heading text-lg font-extrabold text-rose-950">
                Traditional Disconnected Setup
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-rose-900/90">
                {[
                  'Paper KOTs lost between floor and kitchen',
                  'Customers wait 15 minutes just to see a menu or bill',
                  'Manual UPI amounts typed wrong or unverified',
                  'Zero recipe-level stock visibility until items run out',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6">
              <h3 className="font-heading text-lg font-extrabold text-emerald-950">
                With RestroPilot Connected Platform
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-emerald-900/90">
                {[
                  'Real-time order sync across Customer QR, Waiter, KDS & POS',
                  'Instant table QR menu in English, Hindi & Gujarati',
                  'Exact-amount merchant UPI QR with 0% gateway commission',
                  'Automated inventory alerts & owner BI analytics',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Supported Business Types */}
          <div className="mt-14 rounded-2xl border border-zinc-200 bg-[#FAFAF8] p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-amber-700">
                  DESIGNED FOR INDIAN HOSPITALITY
                </p>
                <h3 className="mt-1 font-heading text-xl font-extrabold text-zinc-950">
                  Built for every food business format
                </h3>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => openBookingModal({ mode: 'demo', source: 'Pricing' })}
                className="bg-[#FFB800] font-bold text-[#101010] hover:bg-[#F59E0B]"
              >
                Book Demo for Your Outlet
              </Button>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                'Restaurants',
                'Cafés',
                'Fast Food Centres',
                'Food Courts',
                'Cloud Kitchens',
                'Hotels',
                'Small Food Businesses',
                'Multi-branch Restaurants',
              ].map((type) => (
                <div
                  key={type}
                  className="flex items-center gap-2.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-zinc-800"
                >
                  <Store className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                  <span>{type}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. PRICING SECTION — Crisp White */}
      <section id="pricing" className="border-b border-zinc-200 bg-white py-16 text-zinc-900 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-amber-600">
              PRICING
            </p>
            <h2 className="mt-2 font-heading text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl">
              Choose your plan
            </h2>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-amber-900">
                7-day free trial
              </span>
              <span className="text-sm text-zinc-600">
                Compare Starter and Professional.
              </span>
            </div>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {/* Starter Plan */}
            <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm">
              <div>
                <h3 className="font-heading text-xl font-extrabold text-zinc-950">Starter</h3>
                <p className="mt-1 text-xs text-zinc-500">
                  For small cafés &amp; counter-service outlets
                </p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="font-heading text-4xl font-extrabold text-zinc-950">₹499</span>
                  <span className="text-sm text-zinc-500">/ month</span>
                </div>

                <ul className="mt-6 space-y-3 text-sm text-zinc-700">
                  {[
                    'Digital menu and QR ordering',
                    'Table and order management',
                    'Billing with UPI QR',
                    'Daily sales reports',
                  ].map((f) => (
                    <li key={f} className="flex items-center gap-2.5">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 grid gap-2.5">
                <Button
                  type="button"
                  onClick={() =>
                    openBookingModal({
                      mode: 'trial',
                      plan: 'Starter',
                      source: 'Pricing',
                    })
                  }
                  className="h-11 w-full rounded-xl bg-zinc-950 font-bold text-white hover:bg-zinc-800"
                >
                  Request 7-Day Free Trial
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    openBookingModal({
                      mode: 'demo',
                      plan: 'Starter',
                      source: 'Pricing',
                    })
                  }
                  className="h-10 w-full rounded-xl font-semibold"
                >
                  Book Free Demo
                </Button>
              </div>
            </div>

            {/* Professional Plan */}
            <div className="flex flex-col justify-between rounded-2xl border-2 border-[#FBBF24] bg-white p-7 shadow-md">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heading text-xl font-extrabold text-zinc-950">
                    Professional
                  </h3>
                  <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                    Full Suite
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-500">
                  Complete dining-hall, kitchen &amp; inventory control
                </p>

                <div className="mt-5 flex items-baseline gap-1">
                  <span className="font-heading text-4xl font-extrabold text-zinc-950">
                    {yearlyBilling ? '₹9,999' : '₹999'}
                  </span>
                  <span className="text-sm text-zinc-500">
                    {yearlyBilling ? '/ year' : '/ month'}
                  </span>
                </div>

                <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-lg bg-[#FAF7EE] px-3 py-2 text-xs font-semibold text-zinc-800">
                  <input
                    type="checkbox"
                    checked={yearlyBilling}
                    onChange={(e) => setYearlyBilling(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 accent-amber-500"
                  />
                  <span>Pay ₹9,999 yearly and save ₹1,989</span>
                </label>

                <ul className="mt-5 space-y-3 text-sm text-zinc-700">
                  {[
                    'Everything in Starter',
                    'Waiter app and kitchen display',
                    'Inventory tracking',
                    'Windows desktop software',
                  ].map((f) => (
                    <li key={f} className="flex items-center gap-2.5">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 grid gap-2.5">
                <Button
                  type="button"
                  onClick={() =>
                    openBookingModal({
                      mode: 'trial',
                      plan: 'Professional',
                      source: 'Pricing',
                    })
                  }
                  className="h-11 w-full rounded-xl bg-[#FFB800] font-bold text-[#101010] hover:bg-[#F59E0B]"
                >
                  Request 7-Day Free Trial
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    openBookingModal({
                      mode: 'demo',
                      plan: 'Professional',
                      source: 'Pricing',
                    })
                  }
                  className="h-10 w-full rounded-xl font-semibold"
                >
                  Book Free Demo
                </Button>
              </div>
            </div>
          </div>

          {/* Expandable Plan Comparison */}
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-zinc-700 hover:text-zinc-950"
            >
              <span>Compare plan features</span>
              <ChevronDown
                className={cn('h-4 w-4 transition-transform', showCompare && 'rotate-180')}
              />
            </button>

            {showCompare ? (
              <div className="mt-5 overflow-hidden rounded-2xl border border-zinc-200 text-left">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-50 text-xs font-bold uppercase text-zinc-600">
                    <tr>
                      <th className="px-4 py-3">Feature</th>
                      <th className="px-4 py-3 text-center">Starter</th>
                      <th className="px-4 py-3 text-center">Professional</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {PLAN_COMPARISON.map((row) => (
                      <tr key={row.feature}>
                        <td className="px-4 py-3 font-medium text-zinc-800">{row.feature}</td>
                        <td className="px-4 py-3 text-center font-semibold">
                          {row.starter ? (
                            <span className="text-emerald-700">Yes</span>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center font-semibold">
                          {row.pro ? (
                            <span className="text-emerald-700">Yes</span>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* 6. CATEGORIZED & SEARCHABLE FAQS — Crisp White */}
      <section id="faq" className="bg-white py-16 text-zinc-900 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-amber-600">
                FAQS
              </p>
              <h2 className="font-heading text-3xl font-extrabold tracking-tight text-zinc-950">
                Common questions
              </h2>
              <div className="relative pt-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  value={faqSearch}
                  onChange={(e) => {
                    setFaqSearch(e.target.value);
                    setOpenFaqIndex(0);
                  }}
                  placeholder="Search questions (UPI, GST, trial, Gujarat...)"
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-[#FAFAF8] pl-9 pr-3 text-sm text-zinc-900 outline-none focus:border-[#FFB800]"
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {FAQ_CATEGORIES.map((cat) => {
                  const active = cat === faqCategory;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setFaqCategory(cat);
                        setOpenFaqIndex(0);
                      }}
                      className={cn(
                        'rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors',
                        active
                          ? 'bg-[#FFB800] text-[#101010]'
                          : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                      )}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 lg:col-span-7">
              {faqsForCategory.length === 0 ? (
                <div className="rounded-2xl border border-zinc-200 bg-[#FAFAF8] p-6 text-center text-sm text-zinc-600">
                  No matching questions found. Try another keyword or{' '}
                  <button
                    type="button"
                    onClick={() => openBookingModal({ mode: 'demo', source: 'Hero' })}
                    className="font-bold text-amber-700 underline"
                  >
                    ask us during a live demo
                  </button>
                  .
                </div>
              ) : (
                faqsForCategory.map((faq, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div
                      key={faq.q}
                      className={cn(
                        'rounded-2xl border transition-colors',
                        isOpen
                          ? 'border-[#FFB800] bg-[#FAF7EE]'
                          : 'border-zinc-200 bg-white hover:border-zinc-300'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                      >
                        <span className="font-heading text-sm font-bold text-zinc-950 sm:text-base">
                          {faq.q}
                        </span>
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 shrink-0 text-zinc-500 transition-transform',
                            isOpen && 'rotate-180 text-amber-700'
                          )}
                        />
                      </button>
                      {isOpen ? (
                        <div className="px-5 pb-4 text-sm leading-relaxed text-zinc-600">
                          {faq.a}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 7. FINAL CONVERSION CTA */}
      <section className="bg-[#101010] py-16 text-white sm:py-20">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#FFB800]">
            READY TO LAUNCH
          </p>
          <h2 className="mt-2 font-heading text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Bring RestroPilot to your restaurant in 30 minutes
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-zinc-300 sm:text-base">
            Book a free personalized live demo in Gujarati, Hindi, or English, or request your 7-day free trial today.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              size="lg"
              onClick={() => openBookingModal({ mode: 'demo', source: 'Footer' })}
              className="h-12 rounded-xl bg-[#FFB800] px-6 font-bold text-[#101010] hover:bg-[#F59E0B]"
            >
              Book Free Demo
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={() => openBookingModal({ mode: 'trial', source: 'Footer' })}
              className="h-12 rounded-xl border-white/25 bg-white/5 px-5 font-semibold text-white hover:bg-white/15 hover:text-white"
            >
              Start 7-Day Free Trial
            </Button>
            <a
              href={buildWhatsAppUrl('Hi RestroPilot team, I would like to know more about the 7-day free trial and live demo.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white transition-colors hover:bg-emerald-500"
            >
              <MessageCircle className="h-4 w-4" />
              Chat on WhatsApp
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
