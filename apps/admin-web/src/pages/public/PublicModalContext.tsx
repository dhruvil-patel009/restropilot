import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  MessageCircle,
  X,
} from 'lucide-react';
import { buildWhatsAppUrl } from '@restropilot/config';
import type { DemoInterestedPlan } from '@restropilot/types';
import { Button } from '@restropilot/ui';
import { DemoBookingModal, type BookingModalMode } from './DemoBookingModal';
import { trackPublicEvent, type PublicEventSource } from './publicAnalytics';
import {
  PUBLIC_MESSAGES,
  readPublicLanguage,
  savePublicLanguage,
  type PublicLanguage,
} from './publicI18n';

interface PublicModalContextValue {
  language: PublicLanguage;
  setLanguage: (lang: PublicLanguage) => void;
  openBookingModal: (opts?: {
    mode?: BookingModalMode;
    plan?: DemoInterestedPlan;
    source?: PublicEventSource;
  }) => void;
  openVideoTour: (source?: PublicEventSource) => void;
}

const PublicModalContext = React.createContext<PublicModalContextValue | undefined>(undefined);

export function usePublicBooking(): PublicModalContextValue {
  const ctx = React.useContext(PublicModalContext);
  if (!ctx) {
    throw new Error('usePublicBooking must be used within PublicModalProvider');
  }
  return ctx;
}

function ProductTourModal({
  open,
  onClose,
  onBookDemo,
}: {
  open: boolean;
  onClose: () => void;
  onBookDemo: () => void;
}) {
  React.useEffect(() => {
    if (!open) return;
    trackPublicEvent('product_tour_started', { source: 'Hero' });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="RestroPilot Product Tour"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-[#101010] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FFB800]">
              RestroPilot Product Tour
            </p>
            <h2 className="font-heading text-sm font-bold sm:text-base">
              One Platform. Complete Control.
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product tour"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="aspect-video w-full bg-black">
          <video
            src="/videos/restropilot-intro.mp4"
            poster="/images/hero-restaurateur.jpg"
            controls
            autoPlay
            playsInline
            onEnded={() => trackPublicEvent('product_tour_completed', { source: 'Hero' })}
            className="h-full w-full object-contain"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-3.5">
          <p className="text-xs text-zinc-300">
            See QR ordering, Kitchen Display, Smart POS &amp; 0%-fee UPI billing in action.
          </p>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onClose();
              onBookDemo();
            }}
            className="bg-[#FFB800] font-bold text-[#101010] hover:bg-[#E5A600]"
          >
            Book Free Live Demo
          </Button>
        </div>
      </div>
    </div>
  );
}

const DEFAULT_WHATSAPP_URL = buildWhatsAppUrl(
  'Hello RestroPilot,\n\nI am interested in your restaurant management software.\n\nI would like to know more about the free live demo, pricing and 7-day free trial.\n\nPlease share the details.'
);

export function PublicModalProvider({ children }: { children: React.ReactNode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [language, setLanguageState] = React.useState<PublicLanguage>(() => readPublicLanguage());
  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalMode, setModalMode] = React.useState<BookingModalMode>('demo');
  const [modalPlan, setModalPlan] = React.useState<DemoInterestedPlan>('Help Me Choose');
  const [modalSource, setModalSource] = React.useState<PublicEventSource>('Navbar');
  const [tourOpen, setTourOpen] = React.useState(false);

  const setLanguage = React.useCallback((lang: PublicLanguage) => {
    setLanguageState(lang);
    savePublicLanguage(lang);
  }, []);

  const openBookingModal = React.useCallback(
    (opts?: {
      mode?: BookingModalMode;
      plan?: DemoInterestedPlan;
      source?: PublicEventSource;
    }) => {
      const nextMode = opts?.mode ?? 'demo';
      const nextSource = opts?.source ?? 'Navbar';
      const nextPlan = opts?.plan ?? 'Help Me Choose';
      setModalMode(nextMode);
      setModalPlan(nextPlan);
      setModalSource(nextSource);
      setModalOpen(true);
      trackPublicEvent(
        nextMode === 'trial' ? 'trial_request_clicked' : 'book_demo_clicked',
        { source: nextSource, plan: nextPlan, mode: nextMode }
      );
    },
    []
  );

  const openVideoTour = React.useCallback(() => {
    setTourOpen(true);
  }, []);

  // Support shareable /?bookDemo=true and /?freeTrial=true URLs
  React.useEffect(() => {
    const bookDemo = searchParams.get('bookDemo');
    const freeTrial = searchParams.get('freeTrial');
    if (bookDemo === 'true') {
      openBookingModal({ mode: 'demo', source: 'URL' });
      const next = new URLSearchParams(searchParams);
      next.delete('bookDemo');
      setSearchParams(next, { replace: true });
    } else if (freeTrial === 'true') {
      openBookingModal({ mode: 'trial', source: 'URL' });
      const next = new URLSearchParams(searchParams);
      next.delete('freeTrial');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, openBookingModal]);

  const t = PUBLIC_MESSAGES[language];

  return (
    <PublicModalContext.Provider
      value={{ language, setLanguage, openBookingModal, openVideoTour }}
    >
      {children}

      {/* Desktop Floating WhatsApp Button */}
      <a
        href={DEFAULT_WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with RestroPilot on WhatsApp"
        onClick={() => trackPublicEvent('whatsapp_clicked', { source: 'Footer' })}
        className="fixed bottom-6 right-6 z-40 hidden h-13 items-center gap-2 rounded-full bg-[#16A34A] px-4 py-3 text-xs font-bold text-white shadow-xl transition-transform hover:scale-105 hover:bg-[#15803D] md:inline-flex"
      >
        <MessageCircle className="h-5 w-5" />
        <span>WhatsApp</span>
      </a>

      {/* Mobile Bottom Sticky Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#101010]/95 px-3 py-2.5 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-2 gap-2.5">
          <a
            href={DEFAULT_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackPublicEvent('whatsapp_clicked', { source: 'Mobile Sticky CTA' })}
          >
            <Button
              type="button"
              className="h-11 w-full gap-1.5 rounded-xl bg-[#16A34A] text-xs font-bold text-white hover:bg-[#15803D]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>WhatsApp</span>
            </Button>
          </a>
          <Button
            type="button"
            onClick={() => openBookingModal({ mode: 'demo', source: 'Mobile Sticky CTA' })}
            className="h-11 w-full rounded-xl bg-[#FFB800] text-xs font-extrabold text-[#101010] hover:bg-[#E5A600]"
          >
            {t.bookFreeDemo}
          </Button>
        </div>
      </div>

      <DemoBookingModal
        open={modalOpen}
        mode={modalMode}
        initialPlan={modalPlan}
        source={modalSource}
        language={language}
        onClose={() => setModalOpen(false)}
      />

      <ProductTourModal
        open={tourOpen}
        onClose={() => setTourOpen(false)}
        onBookDemo={() => openBookingModal({ mode: 'demo', source: 'Hero' })}
      />
    </PublicModalContext.Provider>
  );
}
