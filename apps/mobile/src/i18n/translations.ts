import React, { createContext, useContext, useState, useMemo } from 'react';

export type MobileLocale = 'en' | 'hi' | 'gu';

const DICTIONARY: Record<MobileLocale, Record<string, string>> = {
  en: {
    appName: 'RestroPilot',
    tagline: 'The Future of Restaurant Management',
    credit: 'A Product by Dhruvil Patel',
    signIn: 'Sign In',
    email: 'Work Email',
    password: 'Password',
    forgotPassword: 'Forgot Password?',
    selectRestaurant: 'Select Restaurant',
    ownerDashboard: 'Owner Executive',
    managerWorkspace: 'Manager Ops',
    waiterWorkspace: 'Waiter Service',
    kitchenWorkspace: 'Kitchen KDS',
    posBilling: 'POS & Billing',
    inventoryWorkspace: 'Inventory',
    notifications: 'Notifications',
    qrScanner: 'QR Scanner',
    settings: 'Settings',
    logout: 'Sign Out',
    online: 'Online',
    offline: 'Offline',
  },
  hi: {
    appName: 'RestroPilot',
    tagline: 'रेस्तरां प्रबंधन का भविष्य',
    credit: 'ध्रुविल पटेल द्वारा निर्मित',
    signIn: 'साइन इन करें',
    email: 'कार्य ईमेल',
    password: 'पासवर्ड',
    forgotPassword: 'पासवर्ड भूल गए?',
    selectRestaurant: 'रेस्तरां चुनें',
    ownerDashboard: 'ओनर डैशबोर्ड',
    managerWorkspace: 'मैनेजर ऑप्स',
    waiterWorkspace: 'वेटर सेवा',
    kitchenWorkspace: 'किचन KDS',
    posBilling: 'POS और बिलिंग',
    inventoryWorkspace: 'इन्वेंटरी',
    notifications: 'सूचनाएं',
    qrScanner: 'QR स्कैनर',
    settings: 'सेटिंग्स',
    logout: 'साइन आउट',
    online: 'ऑनलाइन',
    offline: 'ऑफ़लाइन',
  },
  gu: {
    appName: 'RestroPilot',
    tagline: 'રેસ્ટોરન્ટ મેનેજમેન્ટનું ભવિષ્ય',
    credit: 'ધ્રુવિલ પટેલ દ્વારા નિર્મિત',
    signIn: 'સાઇન ઇન કરો',
    email: 'કાર્ય ઇમેઇલ',
    password: 'પાસવર્ડ',
    forgotPassword: 'પાસવર્ડ ભૂલી ગયા?',
    selectRestaurant: 'રેસ્ટોરન્ટ પસંદ કરો',
    ownerDashboard: 'ઓનર ડેશબોર્ડ',
    managerWorkspace: 'મેનેજર ઓપ્સ',
    waiterWorkspace: 'વેઇટર સેવા',
    kitchenWorkspace: 'કિચન KDS',
    posBilling: 'POS અને બિલિંગ',
    inventoryWorkspace: 'ઇન્વેન્ટરી',
    notifications: 'સૂચનાઓ',
    qrScanner: 'QR સ્કેનર',
    settings: 'સેટિંગ્સ',
    logout: 'સાઇન આઉટ',
    online: 'ઓનલાઇન',
    offline: 'ઓફલાઇન',
  },
};

interface LocaleContextValue {
  locale: MobileLocale;
  setLocale: (loc: MobileLocale) => void;
  t: (key: string) => string;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'en',
  setLocale: () => {},
  t: (k) => k,
});

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<MobileLocale>('en');

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      t: (key: string) => DICTIONARY[locale][key] ?? DICTIONARY.en[key] ?? key,
    }),
    [locale]
  );

  return React.createElement(LocaleContext.Provider, { value }, children);
}

export function useMobileLocale() {
  return useContext(LocaleContext);
}
