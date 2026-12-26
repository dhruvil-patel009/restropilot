import type { WaiterUiLanguage } from '@restropilot/types';

export interface WaiterMessages {
  appTitle: string;
  homeTab: string;
  tablesTab: string;
  orderTab: string;
  requestsTab: string;
  readyTab: string;
  shiftTab: string;
  profileTab: string;
  liveSync: string;
  reconnecting: string;
  pollingSync: string;
  currentShift: string;
  noShiftToday: string;
  dutyStatus: string;
  checkIn: string;
  startBreak: string;
  resumeDuty: string;
  checkOut: string;
  assignedTables: string;
  allTables: string;
  activeSessions: string;
  pendingRequests: string;
  readyDishes: string;
  activeOrders: string;
  quickActions: string;
  newOrder: string;
  markDelivered: string;
  deliverOne: string;
  acknowledge: string;
  inProgress: string;
  resolve: string;
  placeOrder: string;
  reviewCart: string;
  languageLabel: string;
  available: string;
  busy: string;
  onBreak: string;
  offDuty: string;
}

export const WAITER_MESSAGES: Record<WaiterUiLanguage, WaiterMessages> = {
  en: {
    appTitle: 'Orbit Waiter Workspace',
    homeTab: 'Home',
    tablesTab: 'My Tables',
    orderTab: 'New Order',
    requestsTab: 'Requests',
    readyTab: 'Kitchen Ready',
    shiftTab: 'My Shift',
    profileTab: 'Profile',
    liveSync: 'Live Sync',
    reconnecting: 'Reconnecting…',
    pollingSync: 'Auto Sync',
    currentShift: 'Current Shift',
    noShiftToday: 'No shift scheduled today',
    dutyStatus: 'Attendance Status',
    checkIn: 'Check In',
    startBreak: 'Take Break',
    resumeDuty: 'Resume Duty',
    checkOut: 'Check Out',
    assignedTables: 'My Assigned Tables',
    allTables: 'All Floor Tables',
    activeSessions: 'Active Sessions',
    pendingRequests: 'Guest Requests',
    readyDishes: 'Ready for Delivery',
    activeOrders: 'Active Orders',
    quickActions: 'Quick Floor Actions',
    newOrder: 'Take Order',
    markDelivered: 'Confirm Delivered',
    deliverOne: 'Serve 1',
    acknowledge: 'Acknowledge',
    inProgress: 'On My Way',
    resolve: 'Mark Resolved',
    placeOrder: 'Submit Order',
    reviewCart: 'Review Order',
    languageLabel: 'Interface Language',
    available: 'Available',
    busy: 'Busy',
    onBreak: 'On Break',
    offDuty: 'Off Duty',
  },
  hi: {
    appTitle: 'ऑर्बिट वेटर कार्यक्षेत्र',
    homeTab: 'होम',
    tablesTab: 'मेरी टेबल',
    orderTab: 'नया ऑर्डर',
    requestsTab: 'अनुरोध',
    readyTab: 'तैयार भोजन',
    shiftTab: 'मेरी शिफ्ट',
    profileTab: 'प्रोफ़ाइल',
    liveSync: 'लाइव सिंक',
    reconnecting: 'पुनः जुड़ रहा है…',
    pollingSync: 'ऑटो सिंक',
    currentShift: 'वर्तमान शिफ्ट',
    noShiftToday: 'आज कोई शिफ्ट निर्धारित नहीं',
    dutyStatus: 'ड्यूटी उपस्थिति',
    checkIn: 'चेक इन',
    startBreak: 'ब्रेक लें',
    resumeDuty: 'ड्यूटी शुरू करें',
    checkOut: 'चेक आउट',
    assignedTables: 'मेरी निर्धारित टेबल',
    allTables: 'सभी फ़्लोर टेबल',
    activeSessions: 'सक्रिय सत्र',
    pendingRequests: 'अतिथि अनुरोध',
    readyDishes: 'परोसने के लिए तैयार',
    activeOrders: 'सक्रिय ऑर्डर',
    quickActions: 'त्वरित कार्रवाई',
    newOrder: 'ऑर्डर लें',
    markDelivered: 'डिलीवरी कन्फर्म करें',
    deliverOne: '1 परोसें',
    acknowledge: 'स्वीकार करें',
    inProgress: 'प्रगति में',
    resolve: 'पूर्ण चिह्नित करें',
    placeOrder: 'ऑर्डर भेजें',
    reviewCart: 'ऑर्डर समीक्षा',
    languageLabel: 'भाषा चुनें',
    available: 'उपलब्ध',
    busy: 'व्यस्त',
    onBreak: 'ब्रेक पर',
    offDuty: 'ड्यूटी से बाहर',
  },
  gu: {
    appTitle: 'ઓર્બિટ વેઇટર વર્કસ્પેસ',
    homeTab: 'હોમ',
    tablesTab: 'મારી ટેબલ',
    orderTab: 'નવો ઓર્ડર',
    requestsTab: 'વિનંતીઓ',
    readyTab: 'તૈયાર વાનગીઓ',
    shiftTab: 'મારી શિફ્ટ',
    profileTab: 'પ્રોફાઇલ',
    liveSync: 'લાઇવ સિંક',
    reconnecting: 'ફરી જોડાઈ રહ્યું છે…',
    pollingSync: 'ઓટો સિંક',
    currentShift: 'વર્તમાન શિફ્ટ',
    noShiftToday: 'આજે કોઈ શિફ્ટ નથી',
    dutyStatus: 'હાજરી સ્થિતિ',
    checkIn: 'ચેક ઇન',
    startBreak: 'બ્રેક લો',
    resumeDuty: 'ફરજ શરૂ કરો',
    checkOut: 'ચેક આઉટ',
    assignedTables: 'મારી ફાળવેલ ટેબલ',
    allTables: 'બધી ફ્લોર ટેબલ',
    activeSessions: 'સક્રિય સેશન',
    pendingRequests: 'મહેમાન વિનંતીઓ',
    readyDishes: 'પીરસવા માટે તૈયાર',
    activeOrders: 'ચાલુ ઓર્ડર',
    quickActions: 'ઝડપી ક્રિયાઓ',
    newOrder: 'ઓર્ડર લો',
    markDelivered: 'ડિલિવરી કન્ફર્મ કરો',
    deliverOne: '1 પીરસો',
    acknowledge: 'સ્વીકારો',
    inProgress: 'પ્રગતિમાં',
    resolve: 'પૂર્ણ કરો',
    placeOrder: 'ઓર્ડર મોકલો',
    reviewCart: 'ઓર્ડર સમીક્ષા',
    languageLabel: 'ભાષા પસંદ કરો',
    available: 'ઉપલબ્ધ',
    busy: 'વ્યસ્ત',
    onBreak: 'બ્રેક પર',
    offDuty: 'ફરજ બહાર',
  },
};

const STORAGE_KEY = 'restropilot-waiter-lang';

export function loadPersistedWaiterLanguage(fallback: WaiterUiLanguage = 'en'): WaiterUiLanguage {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    if (val === 'en' || val === 'hi' || val === 'gu') return val;
  } catch {
    // ignore storage restriction
  }
  return fallback;
}

export function persistWaiterLanguage(lang: WaiterUiLanguage): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage restriction
  }
}
