import * as React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Globe, Mail, Menu, MessageCircle, Phone, X } from 'lucide-react';
import { BUSINESS_INFO } from '@restropilot/config';
import { BrandLogo, Button, ThemeToggle } from '@restropilot/ui';
import { cn } from '@restropilot/utils';
import { trackPublicEvent } from './publicAnalytics';
import { PUBLIC_MESSAGES, type PublicLanguage } from './publicI18n';
import { PublicModalProvider, usePublicBooking } from './PublicModalContext';
import { getPublicEnvBadge } from './releaseMetadata';

function PublicShellInner({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { language, setLanguage, openBookingModal } = usePublicBooking();
  const t = PUBLIC_MESSAGES[language];
  const envBadge = getPublicEnvBadge();
  const currentYear = new Date().getFullYear();

  const navLinks = [
    { href: '/', label: t.navHome, isAnchor: false },
    { href: '/#modules', label: t.navFeatures, isAnchor: true },
    { href: '/how-it-works', label: t.navHowItWorks, isAnchor: false },
    { href: '/#billing', label: t.navUpiBilling, isAnchor: true },
    { href: '/#pricing', label: t.navPricing, isAnchor: true },
    { href: '/#faq', label: t.navFaqs, isAnchor: true },
    { href: '/contact', label: t.navContact, isAnchor: false },
  ] as const;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {envBadge ? (
        <div className="border-b border-amber-500/30 bg-[#18140C] px-4 py-1.5 text-center text-[11px] font-semibold text-amber-300">
          {envBadge} ENVIRONMENT — Not for live production customer transactions
        </div>
      ) : null}

      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#101010]/95 text-white backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2 focus-visible:outline-none">
            <BrandLogo inverted />
          </Link>

          <nav aria-label="Public navigation" className="hidden items-center gap-1 xl:flex">
            {navLinks.map((item) => {
              const active = !item.isAnchor && location.pathname === item.href;
              return item.isAnchor ? (
                <a
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    'text-zinc-200 hover:bg-white/10 hover:text-white'
                  )}
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.href}
                  to={item.href}
                  className={cn(
                    'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'font-semibold text-[#FFB800]'
                      : 'text-zinc-200 hover:bg-white/10 hover:text-white'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {/* Language Selector */}
            <label className="hidden h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs text-zinc-200 sm:inline-flex">
              <Globe className="h-3.5 w-3.5 text-[#FFB800]" aria-hidden="true" />
              <select
                aria-label="Select website language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as PublicLanguage)}
                className="cursor-pointer bg-transparent font-semibold text-white outline-none"
              >
                <option value="en" className="bg-[#1B1B1B] text-white">EN</option>
                <option value="gu" className="bg-[#1B1B1B] text-white">GU</option>
                <option value="hi" className="bg-[#1B1B1B] text-white">HI</option>
              </select>
            </label>

            <ThemeToggle />

            <Link to="/login" className="hidden sm:inline-flex">
              <Button
                size="sm"
                variant="outline"
                className="rounded-lg border-white/20 bg-white/5 font-semibold text-white hover:bg-white/15 hover:text-white"
              >
                {t.signIn}
              </Button>
            </Link>

            <Button
              type="button"
              size="sm"
              onClick={() => openBookingModal({ mode: 'demo', source: 'Navbar' })}
              className="rounded-lg bg-[#FFB800] px-3.5 font-extrabold text-[#101010] hover:bg-[#E5A600] sm:px-4"
            >
              {t.bookNow}
            </Button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/5 text-white xl:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <div className="border-t border-white/10 bg-[#101010] px-4 py-4 xl:hidden">
            <div className="flex flex-col gap-1">
              {navLinks.map((item) =>
                item.isAnchor ? (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/10 hover:text-white"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/10 hover:text-white"
                  >
                    {item.label}
                  </Link>
                )
              )}

              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 sm:hidden">
                <span className="text-xs text-zinc-300">Language</span>
                <select
                  aria-label="Mobile website language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as PublicLanguage)}
                  className="bg-transparent text-xs font-bold text-[#FFB800] outline-none"
                >
                  <option value="en" className="bg-[#1B1B1B] text-white">English</option>
                  <option value="gu" className="bg-[#1B1B1B] text-white">ગુજરાતી</option>
                  <option value="hi" className="bg-[#1B1B1B] text-white">हिन्दी</option>
                </select>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openBookingModal({ mode: 'demo', source: 'Navbar' });
                  }}
                  className="w-full bg-[#FFB800] font-extrabold text-[#101010] hover:bg-[#E5A600]"
                >
                  {t.bookNow}
                </Button>
                <Link to="/login" onClick={() => setMobileOpen(false)}>
                  <Button
                    variant="outline"
                    className="w-full border-white/20 bg-white/5 text-white hover:bg-white/15"
                  >
                    {t.signIn}
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </header>

      <main className="pb-16 md:pb-0">{children}</main>

      <footer className="border-t border-white/10 bg-[#101010] text-zinc-300">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {/* Column 1 — Brand */}
            <div className="space-y-3">
              <BrandLogo inverted />
              <p className="text-xs font-semibold text-white">{BUSINESS_INFO.tagline}</p>
              <p className="text-xs leading-relaxed text-zinc-400">
                Smart restaurant management software for Indian food businesses.
              </p>
            </div>

            {/* Column 2 — Product */}
            <div className="space-y-2.5 text-xs">
              <p className="font-bold uppercase tracking-wider text-white">Product</p>
              <div className="flex flex-col gap-2 text-zinc-400">
                <Link to="/features" className="hover:text-white">Features</Link>
                <a href="/#modules" className="hover:text-white">QR Menu</a>
                <a href="/#modules" className="hover:text-white">Table Management</a>
                <a href="/#modules" className="hover:text-white">Kitchen Display</a>
                <a href="/#billing" className="hover:text-white">UPI Billing</a>
                <a href="/#modules" className="hover:text-white">Inventory</a>
                <a href="/#pricing" className="hover:text-white">Pricing</a>
                <Link to="/downloads" className="hover:text-white">Downloads</Link>
              </div>
            </div>

            {/* Column 3 — Company */}
            <div className="space-y-2.5 text-xs">
              <p className="font-bold uppercase tracking-wider text-white">Company</p>
              <div className="flex flex-col gap-2 text-zinc-400">
                <a href="/#story" className="hover:text-white">Our Story</a>
                <a href="/#why-restropilot" className="hover:text-white">Why RestroPilot</a>
                <button
                  type="button"
                  onClick={() => openBookingModal({ mode: 'demo', source: 'Footer' })}
                  className="text-left hover:text-[#FFB800]"
                >
                  Book Free Demo
                </button>
                <button
                  type="button"
                  onClick={() => openBookingModal({ mode: 'trial', source: 'Footer' })}
                  className="text-left hover:text-[#FFB800]"
                >
                  Free Trial
                </button>
                <a href="/#faq" className="hover:text-white">FAQs</a>
                <Link to="/contact" className="hover:text-white">Contact</Link>
              </div>
            </div>

            {/* Column 4 — Contact */}
            <div className="space-y-2.5 text-xs">
              <p className="font-bold uppercase tracking-wider text-white">Contact</p>
              <div className="flex flex-col gap-2.5 text-zinc-300">
                <a
                  href={BUSINESS_INFO.telHref}
                  onClick={() => trackPublicEvent('call_clicked', { source: 'Footer' })}
                  className="inline-flex items-center gap-2 hover:text-[#FFB800]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#FFB800]" />
                  <span>{BUSINESS_INFO.phone}</span>
                </a>
                <a
                  href={BUSINESS_INFO.mailtoHref}
                  className="inline-flex items-center gap-2 hover:text-[#FFB800]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#FFB800]" />
                  <span>{BUSINESS_INFO.email}</span>
                </a>
                <a
                  href={BUSINESS_INFO.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackPublicEvent('whatsapp_clicked', { source: 'Footer' })}
                  className="inline-flex items-center gap-2 font-semibold text-[#16A34A] hover:underline"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp Support</span>
                </a>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-zinc-400 lg:flex-row">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <span>© {currentYear} RestroPilot. All rights reserved.</span>
              <span>•</span>
              <span>
                Developed by <strong className="text-[#FFB800]">{BUSINESS_INFO.developerName}</strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link to="/privacy" className="hover:text-white">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-white">Terms &amp; Conditions</Link>
              <Link to="/refund-policy" className="hover:text-white">Refund &amp; Cancellation Policy</Link>
              <Link to="/contact" className="hover:text-white">Contact &amp; Support</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <PublicModalProvider>
      <PublicShellInner>{children}</PublicShellInner>
    </PublicModalProvider>
  );
}
