import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  ChefHat,
  CreditCard,
  Download,
  HelpCircle,
  Monitor,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { Button } from '@restropilot/ui';
import { cn } from '@restropilot/utils';
import { PublicShell } from './PublicShell';
import { RELEASE_ARTIFACTS, SCREENSHOT_GALLERY, usePageSeo } from './releaseMetadata';

const PROBLEMS_SOLUTIONS = [
  {
    problem: 'Disconnected QR menus, POS, and kitchen printers',
    solution: 'Every QR or waiter order flows atomically into KDS stations, billing, and inventory.',
  },
  {
    problem: 'Unverified UPI screenshots & billing mismatches',
    solution: 'Direct merchant UPI QR with explicit UTR/payment verification and immutable invoice snapshots.',
  },
  {
    problem: 'Blind food costs & surprise ingredient stockouts',
    solution: 'Versioned recipe BOMs, FEFO batch tracking, wastage logs, and estimated operating profit.',
  },
] as const;

const FEATURE_BENTO = [
  {
    icon: QrCode,
    title: 'Customer QR Ordering',
    desc: 'Permanent table QR codes, multi-language menus (EN/HI/GU), variants, add-ons, and live order tracking without mandatory guest signup.',
  },
  {
    icon: ChefHat,
    title: 'Kitchen Display & Waiter PWA',
    desc: 'Station-routed KOT tickets, prep timers, partial item readiness, service requests, and table delivery confirmation.',
  },
  {
    icon: CreditCard,
    title: 'Smart POS, GST & Direct UPI',
    desc: 'CGST/SGST/IGST breakdown, split & mixed payments, cash register drawer sessions, refunds, and consent-based WhatsApp/PDF receipts.',
  },
  {
    icon: Boxes,
    title: 'Inventory & Recipe Costing',
    desc: 'Ingredient unit conversions, FEFO batches, expiry alerts, supplier POs & GRNs, cycle counts, and automatic consumption.',
  },
  {
    icon: BarChart3,
    title: 'Business Intelligence Studio',
    desc: 'Executive KPIs, menu engineering (Stars/Plowhorses/Puzzles/Dogs), GST summaries, custom report builder, and rule-based insights.',
  },
  {
    icon: ShieldCheck,
    title: 'Multi-Tenant RBAC & RLS',
    desc: 'PostgreSQL row-level security, PKCE authentication, server-authoritative pricing, and complete tenant isolation across restaurants.',
  },
] as const;

const WORKFLOW_STEPS = [
  { step: '01', title: 'Onboard & Configure', detail: 'Set up outlets, GST settings, merchant UPI VPA, menu items, recipes, and table QRs.' },
  { step: '02', title: 'Order from QR or POS', detail: 'Diners scan table QRs or waiters/cashiers punch orders into Smart POS with idempotency.' },
  { step: '03', title: 'Cook & Serve in Sync', detail: 'KDS routes tickets by station; waiters receive food-ready alerts and confirm delivery.' },
  { step: '04', title: 'Settle & Analyze', detail: 'Generate GST invoices, verify Cash/Card/UPI, reconcile inventory, and review BI reports.' },
] as const;

const FAQS = [
  {
    q: 'Does RestroPilot charge a commission per QR order or UPI transaction?',
    a: 'No. Direct merchant UPI QRs pay directly to your configured merchant VPA, and payment verification is recorded inside your restaurant workspace.',
  },
  {
    q: 'Can we run RestroPilot on Web, Windows Desktop, and Android together?',
    a: 'Yes. All three surfaces connect to the same Supabase PostgreSQL backend with real-time synchronization and tenant-scoped RLS.',
  },
  {
    q: 'Do guests need to download an app or create an account to order?',
    a: 'No. Guests scan the table QR code in any mobile browser to view the menu, place orders, call a waiter, or request the bill.',
  },
  {
    q: 'Is automated GST return filing or third-party payment gateway settlement included in V1.0?',
    a: 'V1.0 provides finalized GST invoice summaries, accountant-friendly exports, and Direct UPI QR verification. Automated gateway settlement and statutory GST filing are not claimed.',
  },
] as const;

export function HomePage() {
  usePageSeo(
    'RestroPilot — Orbit OS 2.0 | Your Restaurant. One Powerful Platform.',
    'From the first order to the final bill. Manage your entire restaurant with one connected operating system.',
    '/'
  );

  const [activeShot, setActiveShot] = React.useState<(typeof SCREENSHOT_GALLERY)[number]['id']>('executive');
  const currentShot = SCREENSHOT_GALLERY.find((s) => s.id === activeShot) ?? SCREENSHOT_GALLERY[0];

  return (
    <PublicShell>
      {/* 2. Cinematic Product Hero */}
      <section className="orbit-surface relative overflow-hidden border-b border-border py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5 text-orbit-ember" aria-hidden="true" />
              RestroPilot Orbit OS 2.0 · Release Candidate V1.0.0
            </span>

            <h1 className="mt-6 font-heading text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Your Restaurant.{' '}
              <span className="bg-gradient-to-r from-primary via-primary-glow to-orbit-ember bg-clip-text text-transparent">
                One Powerful Platform.
              </span>
            </h1>

            <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
              From the first order to the final bill. Manage your entire restaurant with one connected operating system.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link to="/login">
                <Button size="lg" className="h-12 gap-2 px-6 font-semibold">
                  Get Started
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link to="/features">
                <Button size="lg" variant="outline" className="h-12 px-6 font-semibold">
                  Explore RestroPilot
                </Button>
              </Link>
              <Link to="/downloads">
                <Button size="lg" variant="ghost" className="h-12 gap-2 px-6 font-semibold">
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download App
                </Button>
              </Link>
            </div>

            <p className="mt-6 text-xs font-medium text-muted-foreground">
              <strong className="text-foreground">RestroPilot</strong> · The Future of Restaurant Management · A Product by Dhruvil Patel
            </p>
          </div>

          {/* 3. Actual Product Screenshots */}
          <div className="mt-14">
            <div className="mb-4 flex flex-wrap justify-center gap-2">
              {SCREENSHOT_GALLERY.map((shot) => (
                <button
                  key={shot.id}
                  type="button"
                  onClick={() => setActiveShot(shot.id)}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                    shot.id === activeShot
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground'
                  )}
                >
                  {shot.label}
                </button>
              ))}
            </div>

            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-elevated">
              <img
                src={currentShot.src}
                alt={currentShot.label}
                className="mx-auto max-h-[560px] w-full object-contain bg-[#090E1A]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">{currentShot.label}</span>
                <span>{currentShot.caption}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Restaurant Problems & Solutions */}
      <section className="border-b border-border py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl">
            <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
              Built to eliminate daily dining-hall friction
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Replace fragmented billing tools, paper KOTs, and spreadsheet stock tracking with one synchronized system.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {PROBLEMS_SOLUTIONS.map((item) => (
              <div key={item.problem} className="rounded-2xl border border-border bg-card p-6">
                <p className="text-xs font-bold uppercase tracking-wider text-orbit-ember">Challenge</p>
                <h3 className="mt-1.5 font-heading text-base font-bold text-foreground">{item.problem}</h3>
                <p className="mt-4 text-xs font-bold uppercase tracking-wider text-emerald-400">RestroPilot Solution</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.solution}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Interactive Feature Showcase */}
      <section className="border-b border-border py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                Every operational studio included
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Verified V1.0 modules running on one shared multi-tenant backend.
              </p>
            </div>
            <Link to="/features">
              <Button variant="outline" size="sm">View All Modules</Button>
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURE_BENTO.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-heading text-lg font-bold text-foreground">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6–11. How RestroPilot Works & End-to-End Workflows */}
      <section className="border-b border-border py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl">
            <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
              How RestroPilot works from scan to settlement
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Customer QR ordering, KDS preparation, waiter delivery, Direct UPI QR billing, recipe deduction, and BI analytics work in sequence.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((w) => (
              <div key={w.step} className="rounded-2xl border border-border bg-card p-5">
                <span className="font-mono text-xs font-bold text-primary">STEP {w.step}</span>
                <h3 className="mt-2 font-heading text-base font-bold text-foreground">{w.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{w.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 12–14. Web, Windows & Android Showcase + Download Center Preview */}
      <section className="border-b border-border py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div className="space-y-4">
              <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                Web, Windows Desktop, and Android Mobile
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Run RestroPilot in any modern browser, install RestroPilot Desktop on Windows 10/11 with thermal receipt &amp; KOT printing, or equip waiters, chefs, and owners with the native Android app.
              </p>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-foreground">
                  <Monitor className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Windows x64 Installer &amp; Portable Edition (V1.0.0)</span>
                </div>
                <div className="flex items-center gap-2 text-foreground">
                  <Smartphone className="h-4 w-4 text-orbit-ember" aria-hidden="true" />
                  <span>Android APK (V1.0.0 · API 24+ / Android 7.0+)</span>
                </div>
                <div className="flex items-center gap-2 text-foreground">
                  <UtensilsCrossed className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <span>Interactive Synthetic Sandbox Demo (Read-Only)</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link to="/downloads">
                  <Button className="gap-2">
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Open Download Center
                  </Button>
                </Link>
                <Link to="/demo">
                  <Button variant="outline">Try Interactive Demo</Button>
                </Link>
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-border bg-card p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Verified V1.0.0 Build Checksums
              </p>
              {RELEASE_ARTIFACTS.map((art) => (
                <div key={art.id} className="rounded-xl border border-border bg-background/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-foreground">{art.filename}</span>
                    <span className="font-mono text-xs text-muted-foreground">{art.sizeLabel}</span>
                  </div>
                  <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                    SHA-256: {art.sha256}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 15. Subscription Plans (Honest V1.0 Pilot) */}
      <section className="border-b border-border py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                Transparent Deployment &amp; Plans
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                No fabricated pricing or automated billing claims — pilot onboarding is managed via Super Admin.
              </p>
            </div>
            <Link to="/pricing">
              <Button variant="outline" size="sm">View Plan Details</Button>
            </Link>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                name: 'Single Outlet Pilot',
                status: 'V1.0.0 Available',
                points: ['All 5 web portals + Desktop & Android', 'Direct UPI QR (0% gateway fee)', 'Multi-tenant RLS & GST invoicing'],
              },
              {
                name: 'Multi-Outlet Studio',
                status: 'Super Admin Managed',
                points: ['Centralized outlet switching', 'Role-based staff & shift management', 'BI & custom report exports'],
              },
              {
                name: 'Automated Cloud Billing',
                status: 'Coming Soon',
                points: ['Self-serve subscription checkout', 'Automated plan upgrades', 'Managed release channels'],
              },
            ].map((tier) => (
              <div key={tier.name} className="rounded-2xl border border-border bg-card p-6">
                <span className="inline-block rounded-full bg-primary/12 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                  {tier.status}
                </span>
                <h3 className="mt-3 font-heading text-lg font-bold text-foreground">{tier.name}</h3>
                <ul className="mt-4 space-y-2 text-xs text-muted-foreground">
                  {tier.points.map((pt) => (
                    <li key={pt} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 16–18. FAQ, About & Contact */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-2">
            <div className="space-y-4">
              <h2 className="font-heading text-2xl font-bold tracking-tight">Frequently Asked Questions</h2>
              <div className="space-y-3">
                {FAQS.map((faq) => (
                  <div key={faq.q} className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-start gap-2">
                      <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <div>
                        <h3 className="text-sm font-bold text-foreground">{faq.q}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{faq.a}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-6 rounded-2xl border border-border bg-card p-6 sm:p-8">
              <div className="space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-primary">
                  About RestroPilot
                </span>
                <h2 className="font-heading text-2xl font-bold text-foreground">
                  A Product by Dhruvil Patel
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  RestroPilot is engineered as a unified, multi-tenant restaurant operating system across Web, Windows Desktop, and Android. Built on TypeScript, React, Electron, Expo, and Supabase PostgreSQL with strict row-level security.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link to="/about"><Button variant="outline">About RestroPilot</Button></Link>
                <Link to="/contact"><Button>Contact &amp; Support</Button></Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
