import * as React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandLogo, Button, ThemeToggle } from '@restropilot/ui';
import { cn } from '@restropilot/utils';
import { getPublicEnvBadge } from './releaseMetadata';

const NAV_LINKS = [
  { href: '/#home', label: 'Home' },
  { href: '/#modules', label: 'Modules' },
  { href: '/#billing', label: 'UPI Billing' },
  { href: '/#story', label: 'Our Story' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/#faq', label: 'FAQs' },
] as const;

export function PublicShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const envBadge = getPublicEnvBadge();
  const isHome = location.pathname === '/';

  return (
    <div className="min-h-screen bg-background text-foreground">
      {envBadge ? (
        <div className="border-b border-amber-500/30 bg-[#18140C] px-4 py-1.5 text-center text-[11px] font-semibold text-amber-300">
          {envBadge} ENVIRONMENT — Not for live production customer transactions
        </div>
      ) : null}

      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0E0D0A]/95 text-white backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2 focus-visible:outline-none">
            <BrandLogo inverted />
          </Link>

          <nav aria-label="Public navigation" className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((item) => {
              const active = isHome && item.href === '/#home';
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'font-semibold text-[#FBBF24]'
                      : 'text-zinc-200 hover:bg-white/10 hover:text-white'
                  )}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/demo" className="hidden sm:inline-flex">
              <Button
                size="sm"
                className="rounded-lg bg-[#FBBF24] px-4 font-bold text-[#0E0D0A] hover:bg-[#F59E0B]"
              >
                Try Demo
              </Button>
            </Link>
            <Link to="/login" className="hidden md:inline-flex">
              <Button
                size="sm"
                variant="outline"
                className="rounded-lg border-white/20 bg-white/5 font-semibold text-white hover:bg-white/15 hover:text-white"
              >
                Sign In
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/5 text-white lg:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <div className="border-t border-white/10 bg-[#0E0D0A] px-4 py-4 lg:hidden">
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/10 hover:text-white"
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link to="/demo" onClick={() => setMobileOpen(false)}>
                  <Button className="w-full bg-[#FBBF24] font-bold text-[#0E0D0A] hover:bg-[#F59E0B]">
                    Try Demo
                  </Button>
                </Link>
                <Link to="/login" onClick={() => setMobileOpen(false)}>
                  <Button
                    variant="outline"
                    className="w-full border-white/20 bg-white/5 text-white hover:bg-white/15"
                  >
                    Sign In
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </header>

      <main>{children}</main>

      <footer className="border-t border-white/10 bg-[#0E0D0A] text-zinc-300">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <BrandLogo inverted />
              <p className="text-xs leading-relaxed text-zinc-400">
                One Platform. Complete Control.
              </p>
              <p className="text-xs text-zinc-400">
                Restaurant management for web, Windows and Android.
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              <p className="font-bold text-white">Product</p>
              <div className="flex flex-col gap-2 text-zinc-400">
                <a href="/#modules" className="hover:text-white">Modules</a>
                <a href="/#pricing" className="hover:text-white">7-day free trial</a>
                <a href="/#pricing" className="hover:text-white">Compare plans</a>
                <Link to="/downloads" className="hover:text-white">Downloads</Link>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <p className="font-bold text-white">RestroPilot</p>
              <div className="flex flex-col gap-2 text-zinc-400">
                <a href="/#story" className="hover:text-white">Our story</a>
                <a href="/#faq" className="hover:text-white">FAQs</a>
                <Link to="/demo" className="font-semibold text-zinc-200 hover:text-white">Watch video</Link>
                <Link to="/privacy" className="hover:text-white">Privacy &amp; Terms</Link>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <p className="font-bold text-white">Contact us · Demo</p>
              <div className="flex flex-col gap-2 text-zinc-400">
                <span>+91 00000 00000</span>
                <span>hello@restropilot.example</span>
                <Link to="/contact" className="text-[#FBBF24] hover:underline">Contact &amp; Support</Link>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-6 text-xs text-zinc-400 sm:flex-row">
            <span>© 2026 RestroPilot</span>
            <span>
              Developed by <strong className="text-[#FBBF24]">Dhruvil Patel</strong>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
