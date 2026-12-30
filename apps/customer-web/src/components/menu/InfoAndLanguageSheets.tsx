import {
  Bell,
  Clock,
  Droplets,
  Globe,
  HelpCircle,
  MapPin,
  Phone,
  Receipt,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import {
  MENU_DIETARY_TAGS,
  type CustomerMenuLanguage,
  type CustomerServiceRequestSummary,
  type MenuDietaryTag,
  type PublicCustomerMenuPayload,
  type ServiceRequestType,
} from '@restropilot/types';
import {
  Button,
  DIETARY_TAG_META,
  ResponsiveModal,
  StatusBadge,
} from '@restropilot/ui';
import { getCustomerUiMessages } from '../../i18n/messages';

const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export type MenuSortOrder = 'default' | 'price_asc' | 'price_desc';

export function DietaryFilterSheet({
  open,
  onClose,
  language,
  selectedDietaryTags,
  onToggleDietaryTag,
  availableOnly,
  onChangeAvailableOnly,
  sortOrder,
  onChangeSortOrder,
  onReset,
}: {
  open: boolean;
  onClose: () => void;
  language: CustomerMenuLanguage;
  selectedDietaryTags: MenuDietaryTag[];
  onToggleDietaryTag: (tag: MenuDietaryTag) => void;
  availableOnly: boolean;
  onChangeAvailableOnly: (val: boolean) => void;
  sortOrder: MenuSortOrder;
  onChangeSortOrder: (sort: MenuSortOrder) => void;
  onReset: () => void;
}) {
  const t = getCustomerUiMessages(language);

  return (
    <ResponsiveModal open={open} onClose={onClose} title={t.dietaryFilters}>
      <div className="space-y-5">
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Dietary Preferences
          </p>
          <div className="flex flex-wrap gap-2">
            {MENU_DIETARY_TAGS.map((tag) => {
              const active = selectedDietaryTags.includes(tag);
              const meta = DIETARY_TAG_META[tag];
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onToggleDietaryTag(tag)}
                  aria-pressed={active}
                  className={`min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'border-emerald-700 bg-emeraldDeep text-white shadow-sm'
                      : 'bg-background text-foreground hover:border-primary/50'
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border bg-muted/30 px-3.5 py-2.5 text-sm font-medium">
          <span>{t.availableOnly}</span>
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(e) => onChangeAvailableOnly(e.target.checked)}
            className="h-4 w-4 rounded border-border"
          />
        </label>

        <div className="space-y-2">
          <label htmlFor="customer-menu-sort" className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t.sortBy}
          </label>
          <select
            id="customer-menu-sort"
            value={sortOrder}
            onChange={(e) => onChangeSortOrder(e.target.value as MenuSortOrder)}
            className="h-11 w-full cursor-pointer rounded-xl border bg-card px-3 text-sm font-medium text-foreground shadow-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="default" className="bg-card text-foreground">{t.sortDefault}</option>
            <option value="price_asc" className="bg-card text-foreground">{t.sortPriceAsc}</option>
            <option value="price_desc" className="bg-card text-foreground">{t.sortPriceDesc}</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onReset}>
            Reset
          </Button>
          <Button type="button" onClick={onClose}>
            Apply
          </Button>
        </div>
      </div>
    </ResponsiveModal>
  );
}

export function LanguageSelectorSheet({
  open,
  onClose,
  supportedLanguages,
  currentLanguage,
  onSelectLanguage,
}: {
  open: boolean;
  onClose: () => void;
  supportedLanguages: readonly CustomerMenuLanguage[];
  currentLanguage: CustomerMenuLanguage;
  onSelectLanguage: (lang: CustomerMenuLanguage) => void;
}) {
  const t = getCustomerUiMessages(currentLanguage);

  return (
    <ResponsiveModal open={open} onClose={onClose} title={t.languageLabel}>
      <div className="space-y-2.5">
        {supportedLanguages.map((lang) => {
          const msg = getCustomerUiMessages(lang);
          const active = lang === currentLanguage;
          return (
            <button
              key={lang}
              type="button"
              onClick={() => {
                onSelectLanguage(lang);
                onClose();
              }}
              className={`flex min-h-[48px] w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
                active
                  ? 'border-emerald-700 bg-emerald-50/70 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-100'
                  : 'bg-card hover:border-primary/50'
              }`}
            >
              <span className="inline-flex items-center gap-2.5 font-heading text-sm font-bold">
                <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
                {msg.languageName}
              </span>
              {active ? <StatusBadge label="Selected" tone="success" /> : null}
            </button>
          );
        })}
      </div>
    </ResponsiveModal>
  );
}

export function RestaurantInfoSheet({
  open,
  onClose,
  menuData,
  isRestaurantOpen,
  language,
  activeRequests = [],
  canRequestAssistance = false,
  onSendAssistanceRequest,
}: {
  open: boolean;
  onClose: () => void;
  menuData: PublicCustomerMenuPayload;
  isRestaurantOpen: boolean;
  language: CustomerMenuLanguage;
  activeRequests?: readonly CustomerServiceRequestSummary[];
  canRequestAssistance?: boolean;
  onSendAssistanceRequest?: (type: ServiceRequestType) => void;
}) {
  const restaurant = menuData.restaurant;
  if (!restaurant) return null;

  const t = getCustomerUiMessages(language);
  const weeklyHours = menuData.weeklyHours ?? [];
  const assistance = restaurant.assistanceConfig;
  const anyAssistanceEnabled =
    assistance.allowCallWaiter ||
    assistance.allowRequestWater ||
    assistance.allowRequestAssistance ||
    assistance.allowBillRequest;

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title={restaurant.publicName}
      description={restaurant.tagline ?? t.restaurantInfo}
    >
      <div className="space-y-5 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            label={isRestaurantOpen ? t.openNow : t.closedNow}
            tone={isRestaurantOpen ? 'success' : 'warning'}
          />
          {restaurant.dineInEnabled ? <StatusBadge label="Dine-In" tone="neutral" /> : null}
          {restaurant.takeawayEnabled ? <StatusBadge label="Takeaway" tone="neutral" /> : null}
        </div>

        {restaurant.description ? (
          <p className="leading-relaxed text-muted-foreground">{restaurant.description}</p>
        ) : null}

        {(restaurant.publicAddress || restaurant.publicPhone || restaurant.publicEmail || restaurant.websiteUrl) ? (
          <div className="space-y-2 rounded-xl border bg-muted/30 p-3.5 text-xs">
            {restaurant.publicAddress ? (
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>{restaurant.publicAddress}</span>
              </p>
            ) : null}
            {restaurant.publicPhone ? (
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <a href={`tel:${restaurant.publicPhone}`} className="font-medium hover:underline">
                  {restaurant.publicPhone}
                </a>
              </p>
            ) : null}
            {restaurant.publicEmail ? (
              <p className="text-muted-foreground">Email: {restaurant.publicEmail}</p>
            ) : null}
            {restaurant.websiteUrl ? (
              <a
                href={restaurant.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block font-semibold text-primary hover:underline"
              >
                {restaurant.websiteUrl}
              </a>
            ) : null}
          </div>
        ) : null}

        {weeklyHours.length > 0 ? (
          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {t.openingHours} ({restaurant.timezone})
            </h3>
            <div className="divide-y rounded-xl border bg-card">
              {weeklyHours.map((day) => (
                <div key={day.dayOfWeek} className="flex items-center justify-between px-3 py-2 text-xs">
                  <span className="font-medium">{WEEKDAY_NAMES[day.dayOfWeek] ?? `Day ${day.dayOfWeek}`}</span>
                  <span className="text-muted-foreground">
                    {!day.isOpen || day.intervals.length === 0
                      ? 'Closed'
                      : day.intervals.map((iv) => `${iv.open} – ${iv.close}`).join(', ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {restaurant.publicPolicies ? (
          <div className="space-y-1">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t.policiesLabel}
            </h3>
            <p className="rounded-xl border bg-muted/20 p-3 text-xs leading-relaxed text-muted-foreground">
              {restaurant.publicPolicies}
            </p>
          </div>
        ) : null}

        {/* Customer Assistance Actions */}
        {anyAssistanceEnabled ? (
          <div className="space-y-2.5 rounded-xl border border-dashed bg-muted/25 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span>Table Assistance</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([
                { enabled: assistance.allowCallWaiter, type: 'CALL_WAITER' as const, label: t.callWaiter, Icon: Bell },
                { enabled: assistance.allowRequestWater, type: 'REQUEST_WATER' as const, label: t.requestWater, Icon: Droplets },
                { enabled: assistance.allowRequestAssistance, type: 'REQUEST_ASSISTANCE' as const, label: t.requestAssistance, Icon: HelpCircle },
                { enabled: assistance.allowBillRequest, type: 'REQUEST_BILL' as const, label: t.requestBill, Icon: Receipt },
              ]).filter((x) => x.enabled).map(({ type, label, Icon }) => {
                const openReq = activeRequests.find(
                  (r) => r.requestType === type && (r.status === 'PENDING' || r.status === 'ACKNOWLEDGED')
                );
                return (
                  <button
                    key={type}
                    type="button"
                    disabled={!onSendAssistanceRequest || Boolean(openReq)}
                    onClick={() => onSendAssistanceRequest?.(type)}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                      openReq
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : canRequestAssistance && onSendAssistanceRequest
                          ? 'bg-background hover:border-primary'
                          : 'bg-background/60 text-muted-foreground opacity-75'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{openReq ? `${label} (${openReq.status})` : label}</span>
                  </button>
                );
              })}
            </div>
            {!canRequestAssistance ? (
              <p className="text-[11px] text-muted-foreground">{t.assistancePendingNote}</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </ResponsiveModal>
  );
}
