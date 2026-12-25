import type { CustomerMenuLanguage } from '@restropilot/types';

export interface CustomerUiMessages {
  languageName: string;
  viewMenu: string;
  addToCart: string;
  updateItem: string;
  yourCart: string;
  cartEmptyTitle: string;
  cartEmptyDesc: string;
  continueBrowsing: string;
  clearCart: string;
  subtotal: string;
  estimatedTax: string;
  taxIncludedNote: string;
  estimatedTotal: string;
  checkoutPendingNoticeTitle: string;
  checkoutPendingNoticeBody: string;
  searchPlaceholder: string;
  clearSearch: string;
  noResultsTitle: string;
  noResultsDesc: string;
  allCategories: string;
  featuredTitle: string;
  bestsellersTitle: string;
  chefRecommendedTitle: string;
  dietaryFilters: string;
  availableOnly: string;
  sortBy: string;
  sortDefault: string;
  sortPriceAsc: string;
  sortPriceDesc: string;
  soldOut: string;
  unavailableSchedule: string;
  prepTimeMinutes: string;
  allergensLabel: string;
  variantsLabel: string;
  addonsRequired: string;
  addonsOptional: string;
  specialInstructions: string;
  instructionsPlaceholder: string;
  restaurantInfo: string;
  openingHours: string;
  openNow: string;
  closedNow: string;
  addressLabel: string;
  contactLabel: string;
  policiesLabel: string;
  tableLabel: string;
  languageLabel: string;
  callWaiter: string;
  requestWater: string;
  requestAssistance: string;
  requestBill: string;
  assistancePendingNote: string;
  staleMenuBanner: string;
  liveSyncActive: string;
  retryAction: string;
  editLabel: string;
  removeLabel: string;
  itemsCountLabel: string;
}

export const CUSTOMER_UI_MESSAGES: Record<CustomerMenuLanguage, CustomerUiMessages> = {
  en: {
    languageName: 'English',
    viewMenu: 'View Menu',
    addToCart: 'Add to Cart',
    updateItem: 'Update Item',
    yourCart: 'Your Cart',
    cartEmptyTitle: 'Your cart is empty',
    cartEmptyDesc: 'Browse the menu and tap any dish to customize portions, spice, and add-ons.',
    continueBrowsing: 'Continue Browsing',
    clearCart: 'Clear Cart',
    subtotal: 'Subtotal',
    estimatedTax: 'Estimated Tax (GST)',
    taxIncludedNote: 'Includes applicable taxes',
    estimatedTotal: 'Estimated Total',
    checkoutPendingNoticeTitle: 'Online ordering opens in Day 10',
    checkoutPendingNoticeBody:
      'Menu pricing and customization are active. Live order placement to kitchen activates in the next milestone; prices shown are estimates until confirmed.',
    searchPlaceholder: 'Search dishes, ingredients, dietary...',
    clearSearch: 'Clear Search',
    noResultsTitle: 'No matching dishes found',
    noResultsDesc: 'Try clearing your search or adjusting dietary filters.',
    allCategories: 'All Dishes',
    featuredTitle: 'Featured Specials',
    bestsellersTitle: 'Guest Bestsellers',
    chefRecommendedTitle: 'Chef’s Recommendations',
    dietaryFilters: 'Filters & Sort',
    availableOnly: 'Available now only',
    sortBy: 'Sort By',
    sortDefault: 'Recommended Order',
    sortPriceAsc: 'Price: Low to High',
    sortPriceDesc: 'Price: High to Low',
    soldOut: 'Sold Out',
    unavailableSchedule: 'Served at scheduled hours',
    prepTimeMinutes: 'min prep',
    allergensLabel: 'Allergens',
    variantsLabel: 'Select Size / Portion',
    addonsRequired: 'Required',
    addonsOptional: 'Optional',
    specialInstructions: 'Special Instructions',
    instructionsPlaceholder: 'e.g. Less oil, no onion, serve hot...',
    restaurantInfo: 'Restaurant Info',
    openingHours: 'Opening Hours',
    openNow: 'Open Now',
    closedNow: 'Currently Closed',
    addressLabel: 'Address',
    contactLabel: 'Contact',
    policiesLabel: 'House Policies',
    tableLabel: 'Table',
    languageLabel: 'Language',
    callWaiter: 'Call Waiter',
    requestWater: 'Request Water',
    requestAssistance: 'Request Assistance',
    requestBill: 'Request Bill',
    assistancePendingNote: 'Staff call requests are previewed only and activate with live ordering in Day 10.',
    staleMenuBanner: 'Offline cached menu shown. Reconnect before placing orders; availability may have changed.',
    liveSyncActive: 'Live menu',
    retryAction: 'Try Again',
    editLabel: 'Edit',
    removeLabel: 'Remove',
    itemsCountLabel: 'items',
  },
  hi: {
    languageName: 'हिन्दी',
    viewMenu: 'मेनू देखें',
    addToCart: 'कार्ट में जोड़ें',
    updateItem: 'आइटम अपडेट करें',
    yourCart: 'आपका कार्ट',
    cartEmptyTitle: 'आपका कार्ट खाली है',
    cartEmptyDesc: 'मेनू देखें और साइज या ऐड-ऑन चुनने के लिए किसी भी डिश पर टैप करें।',
    continueBrowsing: 'मेनू देखना जारी रखें',
    clearCart: 'कार्ट खाली करें',
    subtotal: 'उप-योग',
    estimatedTax: 'अनुमानित कर (GST)',
    taxIncludedNote: 'लागू कर शामिल हैं',
    estimatedTotal: 'अनुमानित कुल राशि',
    checkoutPendingNoticeTitle: 'ऑनलाइन ऑर्डरिंग Day 10 में शुरू होगी',
    checkoutPendingNoticeBody:
      'मेनू कीमतें और कस्टमाइज़ेशन सक्रिय हैं। किचन को लाइव ऑर्डर भेजना अगले चरण में उपलब्ध होगा।',
    searchPlaceholder: 'डिश, सामग्री या डाइट खोजें...',
    clearSearch: 'खोज साफ़ करें',
    noResultsTitle: 'कोई डिश नहीं मिली',
    noResultsDesc: 'अपनी खोज साफ़ करें या डाइटरी फ़िल्टर बदलें।',
    allCategories: 'सभी डिश',
    featuredTitle: 'विशेष व्यंजन',
    bestsellersTitle: 'सबसे लोकप्रिय',
    chefRecommendedTitle: 'शेफ़ की पसंद',
    dietaryFilters: 'फ़िल्टर और क्रम',
    availableOnly: 'केवल उपलब्ध डिश दिखाएं',
    sortBy: 'क्रमबद्ध करें',
    sortDefault: 'सुझावित क्रम',
    sortPriceAsc: 'कीमत: कम से ज़्यादा',
    sortPriceDesc: 'कीमत: ज़्यादा से कम',
    soldOut: 'समाप्त (Sold Out)',
    unavailableSchedule: 'निर्धारित समय पर उपलब्ध',
    prepTimeMinutes: 'मिनट तैयारी',
    allergensLabel: 'एलर्जी जानकारी',
    variantsLabel: 'पोर्शन / साइज चुनें',
    addonsRequired: 'आवश्यक',
    addonsOptional: 'वैकल्पिक',
    specialInstructions: 'विशेष निर्देश',
    instructionsPlaceholder: 'जैसे: कम मसाला, बिना प्याज...',
    restaurantInfo: 'रेस्टोरेंट जानकारी',
    openingHours: 'खुलने का समय',
    openNow: 'अभी खुला है',
    closedNow: 'अभी बंद है',
    addressLabel: 'पता',
    contactLabel: 'संपर्क',
    policiesLabel: 'रेस्टोरेंट नीतियां',
    tableLabel: 'टेबल',
    languageLabel: 'भाषा',
    callWaiter: 'वेटर बुलाएं',
    requestWater: 'पानी मंगाएं',
    requestAssistance: 'सहायता मांगें',
    requestBill: 'बिल मांगें',
    assistancePendingNote: 'स्टाफ़ कॉल सेवा Day 10 लाइव ऑर्डरिंग के साथ सक्रिय होगी।',
    staleMenuBanner: 'ऑफ़लाइन कैश्ड मेनू दिखाया जा रहा है। ताज़ा उपलब्धता के लिए इंटरनेट से जुड़ें।',
    liveSyncActive: 'लाइव मेनू',
    retryAction: 'पुनः प्रयास करें',
    editLabel: 'संपादित करें',
    removeLabel: 'हटाएं',
    itemsCountLabel: 'आइटम',
  },
  gu: {
    languageName: 'ગુજરાતી',
    viewMenu: 'મેનૂ જુઓ',
    addToCart: 'કાર્ટમાં ઉમેરો',
    updateItem: 'આઇટમ અપડેટ કરો',
    yourCart: 'તમારું કાર્ટ',
    cartEmptyTitle: 'તમારું કાર્ટ ખાલી છે',
    cartEmptyDesc: 'મેનૂ જુઓ અને ભાગ અથવા એડ-ઓન પસંદ કરવા કોઈપણ વાનગી પર ટેપ કરો.',
    continueBrowsing: 'મેનૂ જોવાનું ચાલુ રાખો',
    clearCart: 'કાર્ટ ખાલી કરો',
    subtotal: 'પેટા-કુલ',
    estimatedTax: 'અંદાજિત ટેક્સ (GST)',
    taxIncludedNote: 'લાગુ ટેક્સ સમાવિષ્ટ છે',
    estimatedTotal: 'અંદાજિત કુલ રકમ',
    checkoutPendingNoticeTitle: 'ઓનલાઈન ઓર્ડરિંગ Day 10 માં શરૂ થશે',
    checkoutPendingNoticeBody:
      'મેનૂ કિંમતો અને કસ્ટમાઇઝેશન સક્રિય છે. રસોડામાં લાઇવ ઓર્ડર મોકલવાની સુવિધા આગામી તબક્કામાં આવશે.',
    searchPlaceholder: 'વાનગી, સામગ્રી અથવા ડાયેટ શોધો...',
    clearSearch: 'શોધ સાફ કરો',
    noResultsTitle: 'કોઈ વાનગી મળી નથી',
    noResultsDesc: 'તમારી શોધ સાફ કરો અથવા ડાયેટરી ફિલ્ટર બદલો.',
    allCategories: 'બધી વાનગીઓ',
    featuredTitle: 'ખાસ વાનગીઓ',
    bestsellersTitle: 'સૌથી લોકપ્રિય',
    chefRecommendedTitle: 'શેફની ભલામણ',
    dietaryFilters: 'ફિલ્ટર અને ક્રમ',
    availableOnly: 'ફક્ત ઉપલબ્ધ વાનગીઓ',
    sortBy: 'ગોઠવો',
    sortDefault: 'સૂચવેલ ક્રમ',
    sortPriceAsc: 'કિંમત: ઓછી થી વધુ',
    sortPriceDesc: 'કિંમત: વધુ થી ઓછી',
    soldOut: 'ખૂટી ગયું (Sold Out)',
    unavailableSchedule: 'નિયત સમયે ઉપલબ્ધ',
    prepTimeMinutes: 'મિનિટ તૈયારી',
    allergensLabel: 'એલર્જી માહિતી',
    variantsLabel: 'સાઇઝ / પોર્શન પસંદ કરો',
    addonsRequired: 'જરૂરી',
    addonsOptional: 'વૈકલ્પિક',
    specialInstructions: 'ખાસ સૂચનાઓ',
    instructionsPlaceholder: 'દા.ત. ઓછું તેલ, જૈન, કાંદા વગર...',
    restaurantInfo: 'રેસ્ટોરન્ટ માહિતી',
    openingHours: 'ખુલવાનો સમય',
    openNow: 'અત્યારે ખુલ્લું છે',
    closedNow: 'અત્યારે બંધ છે',
    addressLabel: 'સરનામું',
    contactLabel: 'સંપર્ક',
    policiesLabel: 'નિયમો',
    tableLabel: 'ટેબલ',
    languageLabel: 'ભાષા',
    callWaiter: 'વેઇટર બોલાવો',
    requestWater: 'પાણી મંગાવો',
    requestAssistance: 'મદદ માંગો',
    requestBill: 'બિલ માંગો',
    assistancePendingNote: 'સ્ટાફ સહાય વિનંતીઓ Day 10 લાઇવ ઓર્ડરિંગ સાથે શરૂ થશે.',
    staleMenuBanner: 'ઓફલાઇન કેશ્ડ મેનૂ બતાવેલ છે. તાજી ઉપલબ્ધતા માટે ફરી કનેક્ટ કરો.',
    liveSyncActive: 'લાઇવ મેનૂ',
    retryAction: 'ફરી પ્રયાસ કરો',
    editLabel: 'બદલો',
    removeLabel: 'દૂર કરો',
    itemsCountLabel: 'આઇટમ',
  },
};

export function getCustomerUiMessages(language: CustomerMenuLanguage): CustomerUiMessages {
  return CUSTOMER_UI_MESSAGES[language] ?? CUSTOMER_UI_MESSAGES.en;
}
