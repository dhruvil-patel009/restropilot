import {
  ArrowRight,
  Clock,
  Globe,
  Info,
  MapPin,
  Phone,
  Sparkles,
} from 'lucide-react';
import type {
  CustomerMenuLanguage,
  PublicCustomerMenuPayload,
} from '@restropilot/types';
import { Button, Card, CardContent, StatusBadge, ThemeToggle } from '@restropilot/ui';
import { getCustomerUiMessages } from '../../i18n/messages';

export interface WelcomeExperienceViewProps {
  menuData: PublicCustomerMenuPayload;
  isRestaurantOpen: boolean;
  language: CustomerMenuLanguage;
  onSelectLanguage: (lang: CustomerMenuLanguage) => void;
  onExploreMenu: () => void;
  onOpenRestaurantInfo: () => void;
}

export function WelcomeExperienceView({
  menuData,
  isRestaurantOpen,
  language,
  onSelectLanguage,
  onExploreMenu,
  onOpenRestaurantInfo,
}: WelcomeExperienceViewProps) {
  const restaurant = menuData.restaurant;
  const table = menuData.table;
  if (!restaurant || !table) return null;

  const t = getCustomerUiMessages(language);

  return (
    <main className="min-h-screen bg-[#FAF8F5] text-slate-900 dark:bg-background dark:text-foreground">
      {/* Cover Hero */}
      <div
        className="relative h-56 w-full overflow-hidden sm:h-72"
        style={
          restaurant.coverUrl
            ? {
                backgroundImage: `url(${restaurant.coverUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
            : {
                background: `linear-gradient(145deg, #082C24 0%, ${restaurant.primaryColor} 65%, ${restaurant.accentColor} 100%)`,
              }
        }
      >
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/25" />

        <div className="relative z-10 mx-auto flex h-full max-w-2xl flex-col justify-between p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge
              label={isRestaurantOpen ? t.openNow : t.closedNow}
              tone={isRestaurantOpen ? 'success' : 'warning'}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenRestaurantInfo}
                aria-label={t.restaurantInfo}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm hover:bg-white/25"
              >
                <Info className="h-4 w-4" aria-hidden="true" />
              </button>
              <ThemeToggle />
            </div>
          </div>

          <div className="flex items-end gap-4 text-white">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-white/80 bg-white shadow-md sm:h-20 sm:w-20">
              {restaurant.logoUrl ? (
                <img
                  src={restaurant.logoUrl}
                  alt={`${restaurant.publicName} logo`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span
                  className="font-heading text-xl font-extrabold"
                  style={{ color: restaurant.primaryColor }}
                >
                  {restaurant.publicName.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>

            <div className="min-w-0 pb-1">
              <h1 className="truncate font-heading text-2xl font-extrabold tracking-tight sm:text-3xl">
                {restaurant.publicName}
              </h1>
              {restaurant.tagline ? (
                <p className="mt-0.5 truncate text-sm text-white/90">{restaurant.tagline}</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Welcome Content */}
      <div className="mx-auto max-w-2xl space-y-5 px-4 py-6 pb-safe">
        {/* Table Context Pill */}
        <Card className="border-emerald-200/70 shadow-subtle dark:border-emerald-900/50">
          <CardContent className="pt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {t.tableLabel}: {table.displayName}
              </span>
              {table.floorName || table.sectionName ? (
                <span className="text-xs font-medium text-muted-foreground">
                  {[table.floorName, table.sectionName].filter(Boolean).join(' · ')}
                </span>
              ) : null}
            </div>

            {restaurant.welcomeMessage || restaurant.description ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {restaurant.welcomeMessage || restaurant.description}
              </p>
            ) : null}

            {/* Language Selector Pills */}
            {restaurant.supportedLanguages.length > 1 ? (
              <div className="space-y-1.5 pt-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.languageLabel}
                </span>
                <div className="flex flex-wrap gap-2">
                  {restaurant.supportedLanguages.map((lang) => {
                    const labels = getCustomerUiMessages(lang);
                    const active = lang === language;
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => onSelectLanguage(lang)}
                        className={`min-h-[40px] rounded-xl px-4 py-1.5 text-xs font-semibold transition-all ${
                          active
                            ? 'text-white shadow-sm'
                            : 'border bg-background text-muted-foreground hover:text-foreground'
                        }`}
                        style={active ? { backgroundColor: restaurant.primaryColor } : undefined}
                      >
                        {labels.languageName}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <Button
              type="button"
              onClick={onExploreMenu}
              className="min-h-[48px] w-full rounded-2xl text-base font-bold text-white shadow-md"
              style={{ backgroundColor: restaurant.primaryColor }}
            >
              <span>{t.viewMenu}</span>
              <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
            </Button>
          </CardContent>
        </Card>

        {/* Quick Hours & Public Contact Summary */}
        <Card className="shadow-subtle">
          <CardContent className="pt-4 space-y-2.5 text-xs text-muted-foreground">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-medium text-foreground">
                <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                {isRestaurantOpen ? t.openNow : t.closedNow}
              </span>
              <button
                type="button"
                onClick={onOpenRestaurantInfo}
                className="font-semibold text-primary hover:underline"
              >
                {t.openingHours} &rarr;
              </button>
            </div>

            {restaurant.publicAddress ? (
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{restaurant.publicAddress}</span>
              </p>
            ) : null}

            {restaurant.publicPhone ? (
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <a href={`tel:${restaurant.publicPhone}`} className="hover:underline">
                  {restaurant.publicPhone}
                </a>
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
