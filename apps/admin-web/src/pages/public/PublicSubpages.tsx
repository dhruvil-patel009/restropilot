import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Mail,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { Button } from '@restropilot/ui';
import { PublicShell } from './PublicShell';
import { RELEASE_ARTIFACTS, SCREENSHOT_GALLERY, usePageSeo } from './releaseMetadata';

export function FeaturesPage() {
  usePageSeo('Features — RestroPilot Orbit OS 2.0', 'Complete operational modules in RestroPilot V1.0.0.', '/features');
  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="font-heading text-3xl font-extrabold sm:text-4xl">Platform Modules &amp; Architecture</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          Every module below is implemented in the RestroPilot monorepo and backed by Supabase PostgreSQL RLS.
        </p>
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {SCREENSHOT_GALLERY.map((item) => (
            <div key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card">
              <img src={item.src} alt={item.label} className="h-48 w-full object-cover object-top" />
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
  usePageSeo('How It Works — RestroPilot', 'End-to-end restaurant workflow from QR scan to GST settlement.', '/how-it-works');
  const flow = [
    ['1. Restaurant Onboarding', 'Super Admin creates the restaurant tenant and assigns the Restaurant Admin.'],
    ['2. Menu, Recipes & Tables', 'Admin configures menu items, variants, recipe BOMs, and generates table QR codes.'],
    ['3. Customer QR or Waiter Order', 'Guests scan QR (:3001) or waiters punch orders (:3002 / Mobile) using atomic RPCs.'],
    ['4. KDS & Delivery', 'Kitchen Display (:3003) tracks prep timers; waiters confirm food delivery to tables.'],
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

export function DownloadsPage() {
  usePageSeo('Download Center — RestroPilot V1.0.0', 'Download RestroPilot for Windows x64, Android, or Web.', '/downloads');
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const copyHash = async (id: string, hash: string) => {
    await navigator.clipboard.writeText(hash);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <PublicShell>
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-extrabold sm:text-4xl">Software Download Center</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Verified V1.0.0 release artifacts with exact file sizes, SHA-256 checksums, and signing status.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {RELEASE_ARTIFACTS.map((art) => (
            <div key={art.id} className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6">
              <div className="space-y-3">
                <span className="inline-block rounded-full bg-primary/12 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                  {art.platform}
                </span>
                <h2 className="font-heading text-lg font-bold text-foreground">{art.title}</h2>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p><strong className="text-foreground">File:</strong> <code>{art.filename}</code></p>
                  <p><strong className="text-foreground">Version:</strong> {art.version} · {art.releaseDate}</p>
                  <p><strong className="text-foreground">Size:</strong> {art.sizeLabel} ({art.sizeBytes.toLocaleString()} bytes)</p>
                </div>

                <div className="rounded-xl border border-border bg-background/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">SHA-256</span>
                    <button
                      type="button"
                      onClick={() => void copyHash(art.id, art.sha256)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                    >
                      {copiedId === art.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedId === art.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="mt-1 break-all font-mono text-[10px] text-foreground">{art.sha256}</p>
                </div>

                <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{art.signingStatus}</span>
                </div>

                <div>
                  <p className="text-xs font-bold text-foreground">Requirements</p>
                  <ul className="mt-1 list-disc pl-4 text-xs text-muted-foreground">
                    {art.requirements.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                </div>

                <div>
                  <p className="text-xs font-bold text-foreground">Installation</p>
                  <ol className="mt-1 list-decimal pl-4 text-xs text-muted-foreground">
                    {art.installSteps.map((s) => <li key={s}>{s}</li>)}
                  </ol>
                </div>
              </div>

              <div className="mt-6">
                {art.downloadUrl ? (
                  <a href={art.downloadUrl} target="_blank" rel="noopener noreferrer">
                    <Button className="w-full gap-2">
                      <Download className="h-4 w-4" />
                      Download {art.filename}
                    </Button>
                  </a>
                ) : (
                  <Button disabled className="w-full gap-2" title="Configure VITE_*_URL for CDN hosting">
                    <Download className="h-4 w-4" />
                    Hosted CDN URL Not Configured
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-heading text-base font-bold text-foreground">Web Application Access</h3>
              <p className="text-xs text-muted-foreground">
                Access the full Restaurant Command Center directly in Chrome, Edge, or Safari.
              </p>
            </div>
            <Link to="/login">
              <Button variant="outline" className="gap-2">
                Open Web App <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

export function PricingPage() {
  usePageSeo('Pricing & Plans — RestroPilot', 'RestroPilot V1.0.0 deployment tiers.', '/pricing');
  return (
    <PublicShell>
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="font-heading text-3xl font-extrabold sm:text-4xl">Subscription &amp; Deployment Plans</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          RestroPilot V1.0.0 is currently provisioned through Super Admin onboarding. Automated self-serve billing is marked Coming Soon.
        </p>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-heading text-xl font-bold">Pilot / Self-Hosted Restaurant</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Full access to Admin Web, Customer QR Menu, Waiter PWA, KDS, Smart POS, BI Studio, Windows Desktop, and Android APK using your Supabase project.
            </p>
            <Link to="/login" className="mt-5 inline-block"><Button>Sign In to Provisioned Outlet</Button></Link>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-heading text-xl font-bold">Managed Cloud SaaS (Coming Soon)</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Automated subscription checkout, multi-branch billing, and managed cloud release channels will be announced prior to public commercial launch.
            </p>
            <Link to="/contact" className="mt-5 inline-block"><Button variant="outline">Contact for Pilot</Button></Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

export function DemoPage() {
  usePageSeo('Interactive Demo — RestroPilot Orbit OS 2.0', 'Synthetic read-only interactive preview of RestroPilot.', '/demo');
  const [selectedTable, setSelectedTable] = React.useState('T-04');
  const syntheticTables = [
    { code: 'T-01', status: 'AVAILABLE', bill: '₹0' },
    { code: 'T-02', status: 'OCCUPIED', bill: '₹1,420' },
    { code: 'T-04', status: 'OCCUPIED', bill: '₹2,180' },
    { code: 'T-07', status: 'RESERVED', bill: '₹0' },
  ];
  return (
    <PublicShell>
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-3xl font-extrabold">Synthetic Read-Only Demo</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Simulated restaurant state for evaluation only — zero real customer data and zero production writes.
            </p>
          </div>
          <span className="rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            SYNTHETIC SANDBOX
          </span>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-heading text-base font-bold">Sample Floor Status</h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {syntheticTables.map((t) => (
                <button
                  key={t.code}
                  type="button"
                  onClick={() => setSelectedTable(t.code)}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    selectedTable === t.code ? 'border-primary bg-primary/10' : 'border-border bg-background/60'
                  }`}
                >
                  <p className="font-heading font-bold">{t.code}</p>
                  <p className="text-xs text-muted-foreground">{t.status} · {t.bill}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-heading text-base font-bold">Selected Table: {selectedTable}</h2>
            <p className="mt-2 text-xs text-muted-foreground">
              In production, selecting a table opens its live Dining Session, KOT status, GST invoice preview, and Direct UPI QR.
            </p>
            <div className="mt-5 flex gap-3">
              <Link to="/login"><Button>Open Real Workspace</Button></Link>
              <Link to="/downloads"><Button variant="outline">Download Desktop / APK</Button></Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

export function AboutPage() {
  usePageSeo('About RestroPilot', 'Built by Dhruvil Patel — The Future of Restaurant Management.', '/about');
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-5">
        <h1 className="font-heading text-3xl font-extrabold">About RestroPilot</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          RestroPilot (<strong className="text-foreground">The Future of Restaurant Management</strong>) is created by <strong className="text-foreground">Dhruvil Patel</strong> as a unified multi-tenant operating system for restaurants, cafés, and dining halls.
        </p>
        <div className="rounded-2xl border border-border bg-card p-6 space-y-2 text-sm text-muted-foreground">
          <p className="flex items-center gap-2 font-semibold text-foreground"><ShieldCheck className="h-4 w-4 text-primary" /> Security-First Architecture</p>
          <p>Built with PostgreSQL Row-Level Security (RLS), PKCE authentication, server-side paise pricing, and zero embedded service-role secrets in client bundles.</p>
        </div>
      </section>
    </PublicShell>
  );
}

export function ContactPage() {
  usePageSeo('Contact & Support — RestroPilot', 'Contact RestroPilot support and deployment inquiries.', '/contact');
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-5">
        <h1 className="font-heading text-3xl font-extrabold">Contact &amp; Support</h1>
        <div className="rounded-2xl border border-border bg-card p-6 space-y-3 text-sm text-muted-foreground">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <Mail className="h-4 w-4 text-primary" /> Support &amp; Pilot Onboarding
          </p>
          <p>For restaurant onboarding, release verification, or technical support, reach out to the creator (Dhruvil Patel) via your configured organization support channel.</p>
          <p className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
            <Terminal className="h-3.5 w-3.5" /> Release Candidate: V1.0.0 · Target Launch: 31 December 2026
          </p>
        </div>
      </section>
    </PublicShell>
  );
}

export function PrivacyPage() {
  usePageSeo('Privacy Policy — RestroPilot', 'RestroPilot data handling and tenant isolation overview.', '/privacy');
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-4">
        <h1 className="font-heading text-3xl font-extrabold">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">
          RestroPilot enforces strict multi-tenant data isolation using Supabase PostgreSQL RLS. Anonymous QR diners are not required to create accounts or share personal contact details to place table orders.
        </p>
      </section>
    </PublicShell>
  );
}

export function TermsPage() {
  usePageSeo('Terms of Service — RestroPilot', 'RestroPilot usage and billing disclaimers.', '/terms');
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-4">
        <h1 className="font-heading text-3xl font-extrabold">Terms of Service</h1>
        <p className="text-sm text-muted-foreground">
          RestroPilot provides operational POS, inventory, and reporting tools. Restaurants remain responsible for verifying Direct UPI settlements, tax classifications, and statutory accounting filings.
        </p>
      </section>
    </PublicShell>
  );
}

export function ChangelogPage() {
  usePageSeo('Changelog — RestroPilot V1.0.0', 'Development milestones from Day 1 to Day 19.', '/changelog');
  const entries = [
    'Day 19: Orbit Launch public website, Download Center, SEO, environment isolation, and V1.0.0 RC.',
    'Day 18: Android mobile application (Expo + React Native) and local APK build.',
    'Day 17: Windows Desktop application (Electron) with NSIS & Portable EXE builds.',
    'Day 16: Centralized Notifications, Realtime Alerts & Communication Automation Studio.',
    'Day 15: Business Intelligence, Profitability, Menu Engineering & Custom Report Builder.',
    'Day 14: Smart POS, GST Billing, Cash Register Drawer & Direct UPI QR.',
    'Day 1–13: Monorepo, Supabase RLS, Auth, Super Admin, Menu, Tables/QR, Orders, KDS, Staff, Inventory.',
  ];
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-5">
        <h1 className="font-heading text-3xl font-extrabold">Release Changelog (V1.0.0)</h1>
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
