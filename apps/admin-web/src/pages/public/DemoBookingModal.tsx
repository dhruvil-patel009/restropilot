import * as React from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  Sparkles,
  X,
} from 'lucide-react';
import { buildWhatsAppUrl, BUSINESS_INFO } from '@restropilot/config';
import {
  DEMO_BUSINESS_TYPES,
  DEMO_LANGUAGES,
  DEMO_PLANS,
  DEMO_TABLE_RANGES,
  INDIAN_STATES_AND_UTS,
  type DemoInterestedPlan,
  type DemoPreferredLanguage,
  type DemoTimeSlotOption,
} from '@restropilot/types';
import {
  freeTrialRequestSchema,
  liveDemoBookingSchema,
  normalizeIndianPhoneToE164,
} from '@restropilot/validation';
import { Button } from '@restropilot/ui';
import { cn, createClientIdempotencyKey } from '@restropilot/utils';
import {
  fetchDemoSlotAvailability,
  getTodayIstDateString,
  submitPublicLead,
  type PublicLeadSubmissionResponse,
} from './demoBookingApi';
import { PUBLIC_MESSAGES, type PublicLanguage } from './publicI18n';
import { trackPublicEvent, type PublicEventSource } from './publicAnalytics';

export type BookingModalMode = 'demo' | 'trial';

export interface DemoBookingModalProps {
  open: boolean;
  mode: BookingModalMode;
  initialPlan?: DemoInterestedPlan;
  source?: PublicEventSource;
  language: PublicLanguage;
  onClose: () => void;
}

export function DemoBookingModal({
  open,
  mode,
  initialPlan = 'Help Me Choose',
  source = 'Navbar',
  language,
  onClose,
}: DemoBookingModalProps) {
  const t = PUBLIC_MESSAGES[language];
  const isTrial = mode === 'trial';
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const submittingRef = React.useRef(false);

  const [idempotencyKey, setIdempotencyKey] = React.useState(() =>
    createClientIdempotencyKey(isTrial ? 'trial' : 'demo')
  );
  const [fullName, setFullName] = React.useState('');
  const [restaurantName, setRestaurantName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [city, setCity] = React.useState('');
  const [stateSearch, setStateSearch] = React.useState('');
  const [selectedState, setSelectedState] = React.useState('Gujarat');
  const [businessType, setBusinessType] = React.useState<string>('Restaurant');
  const [tableRange, setTableRange] = React.useState<string>('');
  const [preferredDate, setPreferredDate] = React.useState<string>(() => getTodayIstDateString());
  const [slots, setSlots] = React.useState<DemoTimeSlotOption[]>([]);
  const [loadingSlots, setLoadingSlots] = React.useState(false);
  const [preferredTimeSlot, setPreferredTimeSlot] = React.useState<string>('');
  const [preferredLanguage, setPreferredLanguage] = React.useState<DemoPreferredLanguage>('English');
  const [interestedPlan, setInterestedPlan] = React.useState<DemoInterestedPlan>(initialPlan);
  const [message, setMessage] = React.useState('');
  const [consentAccepted, setConsentAccepted] = React.useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = React.useState('');
  const [showOptional, setShowOptional] = React.useState(false);
  const [showInlinePrivacy, setShowInlinePrivacy] = React.useState(false);

  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [confirmed, setConfirmed] = React.useState<PublicLeadSubmissionResponse | null>(null);

  React.useEffect(() => {
    setInterestedPlan(initialPlan);
  }, [initialPlan]);

  React.useEffect(() => {
    if (!open) return;
    trackPublicEvent('demo_form_opened', { source, mode, plan: interestedPlan });
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, mode, source, interestedPlan, onClose]);

  React.useEffect(() => {
    if (!open || isTrial || !preferredDate) return;
    let cancelled = false;
    setLoadingSlots(true);
    void fetchDemoSlotAvailability(preferredDate)
      .then((res) => {
        if (cancelled) return;
        setSlots(res);
        const firstAvailable = res.find((s) => s.available);
        setPreferredTimeSlot((prev) => {
          const stillValid = res.some((s) => s.label === prev && s.available);
          return stillValid ? prev : (firstAvailable?.label ?? '');
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, isTrial, preferredDate]);

  if (!open) return null;

  const filteredStates = INDIAN_STATES_AND_UTS.filter((st) =>
    st.toLowerCase().includes(stateSearch.trim().toLowerCase())
  );

  const resetForm = () => {
    setConfirmed(null);
    setSubmitError(null);
    setFieldErrors({});
    setIdempotencyKey(createClientIdempotencyKey(isTrial ? 'trial' : 'demo'));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setSubmitError(null);
    setFieldErrors({});

    const normalizedPhone = normalizeIndianPhoneToE164(phone) ?? phone;
    const rawPayload = {
      idempotencyKey,
      requestType: isTrial ? ('FREE_TRIAL' as const) : ('LIVE_DEMO' as const),
      fullName,
      restaurantName,
      phone: normalizedPhone,
      email,
      city,
      state: selectedState,
      businessType,
      tableRange,
      preferredDate: isTrial ? undefined : preferredDate,
      preferredTimeSlot: isTrial ? undefined : preferredTimeSlot,
      preferredLanguage,
      interestedPlan,
      message,
      consentAccepted,
      source,
      website: websiteHoneypot,
    };

    const parsed = isTrial
      ? freeTrialRequestSchema.safeParse(rawPayload)
      : liveDemoBookingSchema.safeParse(rawPayload);

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const result = await submitPublicLead(parsed.data);
      setConfirmed(result);
      trackPublicEvent(isTrial ? 'trial_request_submitted' : 'demo_form_submitted', {
        source,
        plan: interestedPlan,
        mode,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit request. Please try again.';
      setSubmitError(msg);
      trackPublicEvent('demo_form_failed', { source, mode });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const whatsAppConfirmUrl = confirmed
    ? buildWhatsAppUrl(
        `Hello RestroPilot,\n\nI have submitted a ${isTrial ? '7-day free trial' : 'live demo'} request.\n\nBooking ID: ${confirmed.bookingReference}\n\nPlease help me confirm my ${isTrial ? 'trial' : 'demo'}.\n\nThank you.`
      )
    : BUSINESS_INFO.whatsappUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-booking-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-0 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="relative flex max-h-screen w-full flex-col overflow-y-auto bg-card text-foreground shadow-2xl sm:max-h-[92vh] sm:max-w-4xl sm:rounded-2xl sm:border sm:border-border lg:grid lg:grid-cols-12"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close booking dialog"
          className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/15 text-foreground hover:bg-black/25 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left Column — RestroPilot Value, Timeline & Direct Contact */}
        <aside
          className="relative hidden flex-col justify-between overflow-hidden bg-[#101010] p-7 text-white lg:col-span-5 lg:flex"
          style={{
            backgroundImage:
              'radial-gradient(circle at top right, rgba(255, 184, 0, 0.14), transparent 55%)',
          }}
        >
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <img
                src="/brand/restropilot-chef.png"
                alt="RestroPilot"
                className="h-10 w-10 rounded-xl bg-white/5 object-contain p-1 ring-1 ring-white/15"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <div>
                <div className="font-heading text-lg font-extrabold tracking-tight text-white">
                  Restro<span className="text-[#FFB800]">Pilot</span>
                </div>
                <div className="text-[11px] font-medium text-zinc-400">
                  One Platform. Complete Control.
                </div>
              </div>
            </div>
            <div className="space-y-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFB800]/40 bg-[#FFB800]/10 px-3 py-1 text-[11px] font-bold text-[#FFB800]">
                <Sparkles className="h-3 w-3" />
                {isTrial ? '7-DAY FREE TRIAL' : 'PERSONALIZED LIVE DEMO'}
              </span>
              <h2 className="font-heading text-2xl font-extrabold leading-tight">
                Experience RestroPilot Live
              </h2>
              <p className="text-sm leading-relaxed text-zinc-300">
                Discover how RestroPilot can transform your restaurant operations with a personalized live demonstration.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#FFB800]">
                What Happens Next
              </p>
              <ol className="mt-3 space-y-2.5 text-xs text-zinc-200">
                <li className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFB800] text-[10px] font-extrabold text-[#101010]">
                    1
                  </span>
                  <span>Get an instant booking reference ID &amp; IST slot lock</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFB800]/20 text-[10px] font-extrabold text-[#FFB800]">
                    2
                  </span>
                  <span>15-min live walkthrough in Gujarati, Hindi, or English</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFB800]/20 text-[10px] font-extrabold text-[#FFB800]">
                    3
                  </span>
                  <span>Launch your 7-day free trial with full menu setup</span>
                </li>
              </ol>
            </div>

            <ul className="space-y-2 text-xs text-zinc-300">
              {[
                'QR ordering & Waiter/KDS workflow',
                'Direct 0%-commission UPI billing demo',
                'Pricing guidance (Starter ₹499 / Pro ₹999)',
              ].map((benefit) => (
                <li key={benefit} className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FFB800]" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 space-y-2.5 border-t border-white/10 pt-5 text-xs text-zinc-300">
            <a
              href={BUSINESS_INFO.telHref}
              onClick={() => trackPublicEvent('call_clicked', { source })}
              className="flex items-center gap-2 font-semibold text-white hover:text-[#FFB800]"
            >
              <Phone className="h-4 w-4 text-[#FFB800]" />
              <span>{BUSINESS_INFO.phone}</span>
            </a>
            <a
              href={BUSINESS_INFO.mailtoHref}
              className="flex items-center gap-2 font-semibold text-white hover:text-[#FFB800]"
            >
              <Mail className="h-4 w-4 text-[#FFB800]" />
              <span>{BUSINESS_INFO.email}</span>
            </a>
          </div>
        </aside>

        {/* Right Column — Form OR Confirmation */}
        <div className="p-5 sm:p-7 lg:col-span-7">
          {confirmed ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center space-y-5 py-6 text-center">
              <div className="flex h-16 w-16 animate-bounce items-center justify-center rounded-full bg-[#16A34A]/15 text-[#16A34A]">
                <CheckCircle2 className="h-10 w-10" />
              </div>

              <div className="space-y-1.5">
                <h2 id="demo-booking-modal-title" className="font-heading text-2xl font-extrabold">
                  {isTrial ? t.successTrialTitle : t.successDemoTitle}
                </h2>
                <p className="max-w-md text-sm text-muted-foreground">
                  Thank you for choosing RestroPilot. Our team will contact you shortly to confirm your {isTrial ? '7-day free trial setup' : 'personalized live demo'}.
                </p>
              </div>

              <div className="w-full max-w-md space-y-2 rounded-2xl border border-border bg-muted/40 p-4 text-left text-xs">
                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                  <span className="text-muted-foreground">Booking ID</span>
                  <span className="font-mono text-sm font-extrabold text-primary">
                    {confirmed.bookingReference}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Restaurant</span>
                  <span className="font-bold">{confirmed.restaurantName}</span>
                </div>
                {confirmed.preferredDate ? (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Preferred Date</span>
                    <span className="font-semibold">{confirmed.preferredDate}</span>
                  </div>
                ) : null}
                {confirmed.preferredSlotLabel ? (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Preferred Time (IST)</span>
                    <span className="font-semibold">{confirmed.preferredSlotLabel}</span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Preferred Language</span>
                  <span className="font-semibold">{confirmed.preferredLanguage}</span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-muted-foreground">Status</span>
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-bold text-amber-600 dark:text-amber-400">
                    {t.awaitingConfirmation}
                  </span>
                </div>
              </div>

              <div className="flex w-full max-w-md flex-col gap-2.5 sm:flex-row">
                <a
                  href={whatsAppConfirmUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackPublicEvent('whatsapp_clicked', { source })}
                  className="flex-1"
                >
                  <Button className="h-11 w-full gap-2 bg-[#16A34A] font-bold text-white hover:bg-[#15803D]">
                    <MessageCircle className="h-4 w-4" />
                    {t.chatOnWhatsApp}
                  </Button>
                </a>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    resetForm();
                    onClose();
                  }}
                  className="h-11 flex-1 font-semibold"
                >
                  {t.backToHome}
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="flex items-center justify-between border-b border-border/70 pb-3 pr-8">
                <div>
                  <h2 id="demo-booking-modal-title" className="font-heading text-xl font-extrabold sm:text-2xl">
                    {isTrial ? t.modalTrialTitle : t.modalBookTitle}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    {isTrial ? t.modalTrialSubtitle : t.modalBookSubtitle}
                  </p>
                </div>
              </div>

              {/* Honeypot field (hidden from humans) */}
              <div className="hidden" aria-hidden="true">
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteHoneypot}
                  onChange={(e) => setWebsiteHoneypot(e.target.value)}
                  name="website"
                />
              </div>

              {submitError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs font-medium text-destructive"
                >
                  {submitError}
                </div>
              ) : null}

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="db-fullName" className="block text-xs font-semibold">
                    Full Name *
                  </label>
                  <input
                    id="db-fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rajesh Patel"
                    className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  {fieldErrors.fullName ? (
                    <p className="mt-1 text-[11px] font-medium text-destructive">{fieldErrors.fullName}</p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="db-restaurantName" className="block text-xs font-semibold">
                    Restaurant / Business Name *
                  </label>
                  <input
                    id="db-restaurantName"
                    type="text"
                    required
                    value={restaurantName}
                    onChange={(e) => setRestaurantName(e.target.value)}
                    placeholder="e.g. Saffron Kitchen"
                    className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  {fieldErrors.restaurantName ? (
                    <p className="mt-1 text-[11px] font-medium text-destructive">{fieldErrors.restaurantName}</p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="db-phone" className="block text-xs font-semibold">
                    Mobile / WhatsApp Number (+91) *
                  </label>
                  <div className="mt-1 flex h-10 items-center overflow-hidden rounded-xl border bg-background focus-within:ring-2 focus-within:ring-ring">
                    <span className="border-r bg-muted/50 px-2.5 text-xs font-bold text-muted-foreground">
                      +91
                    </span>
                    <input
                      id="db-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      value={phone}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                        setPhone(digits);
                        if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
                          setFieldErrors((prev) => {
                            const next = { ...prev };
                            delete next.phone;
                            return next;
                          });
                        } else if (digits.length > 0) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            phone: 'Enter a valid 10-digit Indian mobile number (starts with 6–9)',
                          }));
                        }
                      }}
                      placeholder="9876543210"
                      className="h-full w-full bg-transparent px-3 text-sm outline-none"
                    />
                  </div>
                  {fieldErrors.phone ? (
                    <p className="mt-1 text-[11px] font-medium text-destructive">{fieldErrors.phone}</p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="db-email" className="block text-xs font-semibold">
                    Email Address {isTrial ? '*' : '(Optional)'}
                  </label>
                  <input
                    id="db-email"
                    type="email"
                    required={isTrial}
                    value={email}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEmail(val);
                      const trimmed = val.trim();
                      if (!trimmed && !isTrial) {
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next.email;
                          return next;
                        });
                      } else if (trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          email: 'Enter a valid email address with @ (e.g. owner@restaurant.com)',
                        }));
                      } else {
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next.email;
                          return next;
                        });
                      }
                    }}
                    placeholder="owner@restaurant.com"
                    className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  {fieldErrors.email ? (
                    <p className="mt-1 text-[11px] font-medium text-destructive">{fieldErrors.email}</p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="db-city" className="block text-xs font-semibold">
                    City *
                  </label>
                  <input
                    id="db-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Ahmedabad, Surat, Vadodara"
                    className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  {fieldErrors.city ? (
                    <p className="mt-1 text-[11px] font-medium text-destructive">{fieldErrors.city}</p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="db-businessType" className="block text-xs font-semibold">
                    Business Type *
                  </label>
                  <select
                    id="db-businessType"
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border bg-card px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {DEMO_BUSINESS_TYPES.map((bt) => (
                      <option key={bt} value={bt} className="bg-card text-foreground">
                        {bt}
                      </option>
                    ))}
                  </select>
                </div>

                {!isTrial ? (
                  <>
                    <div>
                      <label htmlFor="db-date" className="flex items-center gap-1.5 text-xs font-semibold">
                        <Calendar className="h-3.5 w-3.5 text-primary" />
                        Preferred Demo Date (IST) *
                      </label>
                      <input
                        id="db-date"
                        type="date"
                        required
                        min={getTodayIstDateString()}
                        value={preferredDate}
                        onChange={(e) => setPreferredDate(e.target.value)}
                        className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      {fieldErrors.preferredDate ? (
                        <p className="mt-1 text-[11px] font-medium text-destructive">{fieldErrors.preferredDate}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="db-slot" className="flex items-center gap-1.5 text-xs font-semibold">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        Preferred Time Slot (IST) *
                      </label>
                      <select
                        id="db-slot"
                        required
                        disabled={loadingSlots}
                        value={preferredTimeSlot}
                        onChange={(e) => setPreferredTimeSlot(e.target.value)}
                        className="mt-1 h-10 w-full rounded-xl border bg-card px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {slots.filter((s) => s.available).length === 0 ? (
                          <option value="" className="bg-card text-foreground">
                            {loadingSlots ? 'Loading slots...' : 'No slots left today — pick another date'}
                          </option>
                        ) : (
                          slots.map((s) => (
                            <option
                              key={s.id}
                              value={s.label}
                              disabled={!s.available}
                              className="bg-card text-foreground"
                            >
                              {s.label} {!s.available ? '(Unavailable)' : ''}
                            </option>
                          ))
                        )}
                      </select>
                      {fieldErrors.preferredTimeSlot ? (
                        <p className="mt-1 text-[11px] font-medium text-destructive">{fieldErrors.preferredTimeSlot}</p>
                      ) : null}
                    </div>
                  </>
                ) : null}

                <div>
                  <span className="block text-xs font-semibold">
                    Preferred Language *
                  </span>
                  <div className="mt-1 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Preferred Language">
                    {DEMO_LANGUAGES.map((lang) => {
                      const active = preferredLanguage === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setPreferredLanguage(lang as DemoPreferredLanguage)}
                          className={cn(
                            'h-10 rounded-xl border text-xs font-bold transition-all',
                            active
                              ? 'border-[#FFB800] bg-[#FFB800] text-[#101010] shadow-sm'
                              : 'border-border bg-card text-foreground hover:bg-muted'
                          )}
                        >
                          {lang}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label htmlFor="db-plan" className="block text-xs font-semibold">
                    Interested Plan
                  </label>
                  <select
                    id="db-plan"
                    value={interestedPlan}
                    onChange={(e) => setInterestedPlan(e.target.value as DemoInterestedPlan)}
                    className="mt-1 h-10 w-full rounded-xl border bg-card px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {DEMO_PLANS.map((plan) => (
                      <option key={plan} value={plan} className="bg-card text-foreground">
                        {plan}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Optional Expandable Details (reduces form friction) */}
              <div className="rounded-xl border border-border/80 bg-muted/25 p-3">
                <button
                  type="button"
                  onClick={() => setShowOptional((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  <span>Optional Details (State, Table Count, Message)</span>
                  <span>{showOptional ? 'Hide' : 'Add'}</span>
                </button>

                {showOptional ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="db-state-search" className="block text-xs font-semibold">
                        State / UT
                      </label>
                      <input
                        id="db-state-search"
                        type="text"
                        value={stateSearch}
                        onChange={(e) => setStateSearch(e.target.value)}
                        placeholder="Filter state..."
                        className="mt-1 h-8 w-full rounded-lg border bg-background px-2.5 text-xs outline-none"
                      />
                      <select
                        aria-label="Select state"
                        value={selectedState}
                        onChange={(e) => setSelectedState(e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border bg-card px-2.5 text-xs text-foreground"
                      >
                        <option value="" className="bg-card text-foreground">Select state</option>
                        {filteredStates.map((st) => (
                          <option key={st} value={st} className="bg-card text-foreground">
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="db-tables" className="block text-xs font-semibold">
                        Number of Tables
                      </label>
                      <select
                        id="db-tables"
                        value={tableRange}
                        onChange={(e) => setTableRange(e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border bg-card px-2.5 text-xs text-foreground"
                      >
                        <option value="" className="bg-card text-foreground">Select table count</option>
                        {DEMO_TABLE_RANGES.map((tr) => (
                          <option key={tr} value={tr} className="bg-card text-foreground">
                            {tr}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="db-message" className="block text-xs font-semibold">
                        Additional Message
                      </label>
                      <textarea
                        id="db-message"
                        rows={2}
                        maxLength={1000}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Any specific requirements or questions..."
                        className="mt-1 w-full rounded-lg border bg-background p-2.5 text-xs outline-none"
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Consent Checkbox (never preselected) */}
              <div className="space-y-1.5">
                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-border accent-[#FFB800]"
                  />
                  <span>
                    I agree to be contacted by RestroPilot regarding my demo request and acknowledge the{' '}
                    <button
                      type="button"
                      onClick={() => setShowInlinePrivacy((v) => !v)}
                      className="font-semibold text-primary underline"
                    >
                      Privacy Policy
                    </button>
                    .
                  </span>
                </label>
                {showInlinePrivacy ? (
                  <div className="rounded-lg border border-border bg-muted/40 p-2.5 text-[11px] text-muted-foreground">
                    We collect your contact and restaurant details solely to schedule your demonstration or set up your 7-day trial. For privacy requests, contact{' '}
                    <strong>{BUSINESS_INFO.email}</strong>.
                  </div>
                ) : null}
                {fieldErrors.consentAccepted ? (
                  <p className="text-[11px] font-medium text-destructive">{fieldErrors.consentAccepted}</p>
                ) : null}
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className={cn(
                  'h-12 w-full rounded-xl bg-[#FFB800] text-sm font-extrabold text-[#101010] hover:bg-[#E5A600]'
                )}
              >
                {isSubmitting
                  ? 'Submitting...'
                  : isTrial
                    ? t.submitTrialBtn
                    : t.submitDemoBtn}
              </Button>

              <div className="space-y-1 text-center text-xs text-muted-foreground">
                <p>Free personalized demo • No payment required</p>
                <p>
                  Prefer WhatsApp?{' '}
                  <a
                    href={BUSINESS_INFO.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackPublicEvent('whatsapp_clicked', { source })}
                    className="font-bold text-[#16A34A] hover:underline"
                  >
                    Chat with us.
                  </a>
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
