export type PublicLanguage = 'en' | 'gu' | 'hi';

export interface PublicMessages {
  langName: string;
  navHome: string;
  navFeatures: string;
  navHowItWorks: string;
  navUpiBilling: string;
  navPricing: string;
  navFaqs: string;
  navContact: string;
  signIn: string;
  bookNow: string;
  betaBadge: string;
  heroTitle1: string;
  heroTitle2: string;
  heroSubtitle: string;
  bookFreeDemo: string;
  startFreeTrial: string;
  watchProductTour: string;
  summaryPrice: string;
  summaryTrial: string;
  summaryPlatforms: string;
  modalBookTitle: string;
  modalBookSubtitle: string;
  modalTrialTitle: string;
  modalTrialSubtitle: string;
  submitDemoBtn: string;
  submitTrialBtn: string;
  successDemoTitle: string;
  successTrialTitle: string;
  awaitingConfirmation: string;
  chatOnWhatsApp: string;
  backToHome: string;
  contactHeading: string;
  contactSubheading: string;
}

export const PUBLIC_MESSAGES: Record<PublicLanguage, PublicMessages> = {
  en: {
    langName: 'English',
    navHome: 'Home',
    navFeatures: 'Features',
    navHowItWorks: 'How It Works',
    navUpiBilling: 'UPI Billing',
    navPricing: 'Pricing',
    navFaqs: 'FAQs',
    navContact: 'Contact',
    signIn: 'Sign In',
    bookNow: 'Book Now',
    betaBadge: 'NOW LIVE — OFFICIAL BETA',
    heroTitle1: 'One Platform.',
    heroTitle2: 'Complete Control.',
    heroSubtitle:
      'Manage QR ordering, table service, kitchen operations, inventory and UPI billing from one connected platform built for Indian restaurants.',
    bookFreeDemo: 'Book Free Demo',
    startFreeTrial: 'Start 7-Day Free Trial',
    watchProductTour: 'Watch Product Tour',
    summaryPrice: 'Starting at ₹499/month',
    summaryTrial: '7-Day Free Trial',
    summaryPlatforms: 'Web, Windows & Android',
    modalBookTitle: 'Book Your Free Live Demo',
    modalBookSubtitle:
      'Tell us about your restaurant and choose your preferred demonstration time.',
    modalTrialTitle: 'Request Your 7-Day Free Trial',
    modalTrialSubtitle:
      'Share your restaurant details and our team will set up your 7-day trial workspace.',
    submitDemoBtn: 'Request My Free Demo',
    submitTrialBtn: 'Request 7-Day Free Trial',
    successDemoTitle: 'Demo Request Received!',
    successTrialTitle: 'Free Trial Request Received!',
    awaitingConfirmation: 'Awaiting Confirmation',
    chatOnWhatsApp: 'Chat on WhatsApp',
    backToHome: 'Back to Home',
    contactHeading: "Let's Talk About Your Restaurant",
    contactSubheading:
      "Whether you need a live demonstration, pricing details or technical assistance, we're here to help.",
  },
  gu: {
    langName: 'ગુજરાતી',
    navHome: 'હોમ',
    navFeatures: 'ફીચર્સ',
    navHowItWorks: 'કેવી રીતે કામ કરે છે',
    navUpiBilling: 'UPI બિલિંગ',
    navPricing: 'પ્રાઇસિંગ',
    navFaqs: 'પ્રશ્નો',
    navContact: 'સંપર્ક',
    signIn: 'સાઇન ઇન',
    bookNow: 'બુક કરો',
    betaBadge: 'હવે લાઇવ — ઓફિશિયલ બીટા',
    heroTitle1: 'એક પ્લેટફોર્મ.',
    heroTitle2: 'સંપૂર્ણ નિયંત્રણ.',
    heroSubtitle:
      'ભારતીય રેસ્ટોરન્ટ્સ માટે બનાવેલ એક જ કનેક્ટેડ પ્લેટફોર્મથી QR ઓર્ડરિંગ, ટેબલ સર્વિસ, કિચન, ઇન્વેન્ટરી અને UPI બિલિંગ મેનેજ કરો.',
    bookFreeDemo: 'ફ્રી ડેમો બુક કરો',
    startFreeTrial: '7-દિવસની ફ્રી ટ્રાયલ શરૂ કરો',
    watchProductTour: 'પ્રોડક્ટ ટૂર જુઓ',
    summaryPrice: '₹499/મહિનાથી શરૂ',
    summaryTrial: '7-દિવસની ફ્રી ટ્રાયલ',
    summaryPlatforms: 'Web, Windows અને Android',
    modalBookTitle: 'તમારો ફ્રી લાઇવ ડેમો બુક કરો',
    modalBookSubtitle:
      'તમારા રેસ્ટોરન્ટ વિશે જણાવો અને ડેમો માટે અનુકૂળ સમય પસંદ કરો.',
    modalTrialTitle: 'તમારી 7-દિવસની ફ્રી ટ્રાયલ માટે વિનંતી કરો',
    modalTrialSubtitle:
      'તમારી વિગતો આપો, અમારી ટીમ તમારું 7-દિવસનું ટ્રાયલ વર્કસ્પેસ સેટ કરશે.',
    submitDemoBtn: 'મારો ફ્રી ડેમો રિક્વેસ્ટ કરો',
    submitTrialBtn: '7-દિવસની ફ્રી ટ્રાયલ રિક્વેસ્ટ કરો',
    successDemoTitle: 'ડેમો રિક્વેસ્ટ મળી ગઈ છે!',
    successTrialTitle: 'ફ્રી ટ્રાયલ રિક્વેસ્ટ મળી ગઈ છે!',
    awaitingConfirmation: 'કન્ફર્મેશનની રાહ જોઈ રહ્યા છીએ',
    chatOnWhatsApp: 'WhatsApp પર વાત કરો',
    backToHome: 'હોમ પર પાછા જાઓ',
    contactHeading: 'તમારા રેસ્ટોરન્ટ વિશે વાત કરીએ',
    contactSubheading:
      'લાઇવ ડેમો, પ્રાઇસિંગની માહિતી કે ટેકનિકલ મદદ માટે અમે હંમેશા તૈયાર છીએ.',
  },
  hi: {
    langName: 'हिन्दी',
    navHome: 'होम',
    navFeatures: 'फीचर्स',
    navHowItWorks: 'कैसे काम करता है',
    navUpiBilling: 'UPI बिलिंग',
    navPricing: 'प्राइसिंग',
    navFaqs: 'सवाल-जवाब',
    navContact: 'संपर्क',
    signIn: 'साइन इन',
    bookNow: 'अभी बुक करें',
    betaBadge: 'अब लाइव — ऑफिशियल बीटा',
    heroTitle1: 'एक प्लेटफॉर्म.',
    heroTitle2: 'पूरा कंट्रोल.',
    heroSubtitle:
      'भारतीय रेस्टोरेंट्स के लिए बने एक ही कनेक्टेड प्लेटफॉर्म से QR ऑर्डरिंग, टेबल सर्विस, किचन, इन्वेंटरी और UPI बिलिंग मैनेज करें.',
    bookFreeDemo: 'फ्री डेमो बुक करें',
    startFreeTrial: '7-दिन का फ्री ट्रायल शुरू करें',
    watchProductTour: 'प्रोडक्ट टूर देखें',
    summaryPrice: '₹499/माह से शुरू',
    summaryTrial: '7-दिन का फ्री ट्रायल',
    summaryPlatforms: 'Web, Windows और Android',
    modalBookTitle: 'अपना फ्री लाइव डेमो बुक करें',
    modalBookSubtitle:
      'अपने रेस्टोरेंट के बारे में बताएं और डेमो के लिए पसंदीदा समय चुनें.',
    modalTrialTitle: '7-दिन के फ्री ट्रायल का अनुरोध करें',
    modalTrialSubtitle:
      'अपनी जानकारी दें, हमारी टीम आपका 7-दिन का ट्रायल वर्कस्पेस सेट करेगी.',
    submitDemoBtn: 'मेरा फ्री डेमो अनुरोध भेजें',
    submitTrialBtn: '7-दिन का फ्री ट्रायल अनुरोध भेजें',
    successDemoTitle: 'डेमो अनुरोध प्राप्त हो गया!',
    successTrialTitle: 'फ्री ट्रायल अनुरोध प्राप्त हो गया!',
    awaitingConfirmation: 'कन्फर्मेशन की प्रतीक्षा में',
    chatOnWhatsApp: 'WhatsApp पर चैट करें',
    backToHome: 'होम पर वापस जाएं',
    contactHeading: 'आइए आपके रेस्टोरेंट के बारे में बात करें',
    contactSubheading:
      'चाहे आपको लाइव डेमो चाहिए, प्राइसिंग की जानकारी या टेक्निकल सहायता, हम मदद के लिए तैयार हैं.',
  },
};

const PUBLIC_LANG_KEY = 'restropilot_public_lang_v1';

export function readPublicLanguage(): PublicLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const val = window.localStorage.getItem(PUBLIC_LANG_KEY);
    if (val === 'en' || val === 'gu' || val === 'hi') return val;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function savePublicLanguage(lang: PublicLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PUBLIC_LANG_KEY, lang);
  } catch {
    // ignore storage errors
  }
}
