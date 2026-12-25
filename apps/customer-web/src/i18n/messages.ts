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
  placeOrder: string;
  placingOrder: string;
  confirmUpdatedPrices: string;
  authorizeToOrder: string;
  orderInstructionsPlaceholder: string;
  diningSessionTitle: string;
  waiterSessionRequiredTitle: string;
  waiterSessionRequiredBody: string;
  checkTableStatus: string;
  enterPinTitle: string;
  enterPinPrompt: string;
  verifyingSession: string;
  activateSessionBtn: string;
  startDiningSessionTitle: string;
  startDiningSessionBody: string;
  orderConfirmedTitle: string;
  orderConfirmedSubtitle: string;
  myOrdersTitle: string;
  ordersInVisit: string;
  refreshStatus: string;
  noOrdersYetTitle: string;
  noOrdersYetBody: string;
  orderMoreFood: string;
  cancelOrderBtn: string;
  cancellingOrder: string;
  statusReceived: string;
  statusAccepted: string;
  statusPreparing: string;
  statusReady: string;
  statusServed: string;
  statusRejected: string;
  statusCancelled: string;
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
    checkoutPendingNoticeTitle: 'Browse-Only Digital Menu',
    checkoutPendingNoticeBody:
      'Self-ordering is currently disabled by restaurant settings. Please place your order directly with your server.',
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
    assistancePendingNote: 'Activate a table dining session to send live server requests.',
    staleMenuBanner: 'Offline cached menu shown. Reconnect before placing orders; availability may have changed.',
    liveSyncActive: 'Live menu',
    retryAction: 'Try Again',
    editLabel: 'Edit',
    removeLabel: 'Remove',
    itemsCountLabel: 'items',
    placeOrder: 'Place Order',
    placingOrder: 'Sending Order...',
    confirmUpdatedPrices: 'Review & Confirm Updated Prices',
    authorizeToOrder: 'Start Table Session to Order',
    orderInstructionsPlaceholder: 'Optional note for kitchen (allergy, serving order...)',
    diningSessionTitle: 'Table Dining Authorization',
    waiterSessionRequiredTitle: 'Staff Activation Required',
    waiterSessionRequiredBody: 'Ask your waiter or host to open this table session before placing your first QR order.',
    checkTableStatus: 'Check Table Activation',
    enterPinTitle: 'Enter Table PIN',
    enterPinPrompt: 'Your waiter has a short numeric PIN for this table.',
    verifyingSession: 'Authorizing...',
    activateSessionBtn: 'Activate Dining Session',
    startDiningSessionTitle: 'Ready to Order at Table',
    startDiningSessionBody: 'Tap below to activate your temporary dining session credential for ordering and live tracking.',
    orderConfirmedTitle: 'Order Placed!',
    orderConfirmedSubtitle: 'Your order has been securely recorded. Track live kitchen updates below.',
    myOrdersTitle: 'My Orders & Live Tracking',
    ordersInVisit: 'order(s) in your session',
    refreshStatus: 'Refresh',
    noOrdersYetTitle: 'No orders placed yet',
    noOrdersYetBody: 'Add dishes from the menu to place your first order for this table.',
    orderMoreFood: 'Order More Food',
    cancelOrderBtn: 'Cancel Order',
    cancellingOrder: 'Cancelling...',
    statusReceived: 'Order received',
    statusAccepted: 'Restaurant accepted your order',
    statusPreparing: 'Your food is being prepared',
    statusReady: 'Your food is ready',
    statusServed: 'Your food has been served',
    statusRejected: 'Order could not be accepted',
    statusCancelled: 'Order cancelled',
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
    checkoutPendingNoticeTitle: 'केवल मेन्यू देखने के लिए',
    checkoutPendingNoticeBody:
      'इस समय टेबल QR से सीधा ऑर्डर बंद है। कृपया ऊपर चुनी गई डिश अपने वेटर को बताएं।',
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
    assistancePendingNote: 'लाइव स्टाफ़ सहायता भेजने के लिए कृपया डाइनिंग सत्र शुरू करें।',
    staleMenuBanner: 'ऑफ़लाइन कैश्ड मेनू दिखाया जा रहा है। ताज़ा उपलब्धता के लिए इंटरनेट से जुड़ें।',
    liveSyncActive: 'लाइव मेनू',
    retryAction: 'पुनः प्रयास करें',
    editLabel: 'संपादित करें',
    removeLabel: 'हटाएं',
    itemsCountLabel: 'आइटम',
    placeOrder: 'ऑर्डर भेजें',
    placingOrder: 'ऑर्डर भेजा जा रहा है...',
    confirmUpdatedPrices: 'नई कीमतों की पुष्टि करें',
    authorizeToOrder: 'ऑर्डर करने के लिए टेबल शुरू करें',
    orderInstructionsPlaceholder: 'किचन के लिए वैकल्पिक निर्देश...',
    diningSessionTitle: 'डाइनिंग सत्र अनुमति',
    waiterSessionRequiredTitle: 'वेटर अनुमति आवश्यक',
    waiterSessionRequiredBody: 'पहला QR ऑर्डर करने से पहले कृपया अपने वेटर से टेबल सत्र शुरू करने को कहें।',
    checkTableStatus: 'टेबल स्थिति जांचें',
    enterPinTitle: 'टेबल पिन दर्ज करें',
    enterPinPrompt: 'अपने वेटर द्वारा दिया गया 4-अंकीय पिन दर्ज करें।',
    verifyingSession: 'सत्यापित हो रहा है...',
    activateSessionBtn: 'डाइनिंग सत्र शुरू करें',
    startDiningSessionTitle: 'टेबल ऑर्डरिंग शुरू करें',
    startDiningSessionBody: 'लाइव ऑर्डरिंग और ट्रैकिंग शुरू करने के लिए नीचे टैप करें।',
    orderConfirmedTitle: 'ऑर्डर प्राप्त हुआ!',
    orderConfirmedSubtitle: 'आपका ऑर्डर सफलतापूर्वक दर्ज हो गया है। नीचे लाइव स्थिति देखें।',
    myOrdersTitle: 'मेरे ऑर्डर और लाइव ट्रैकिंग',
    ordersInVisit: 'सत्र के ऑर्डर',
    refreshStatus: 'रीफ़्रेश',
    noOrdersYetTitle: 'अभी कोई ऑर्डर नहीं',
    noOrdersYetBody: 'मेनू से डिश चुनकर पहला ऑर्डर भेजें।',
    orderMoreFood: 'और खाना ऑर्डर करें',
    cancelOrderBtn: 'ऑर्डर रद्द करें',
    cancellingOrder: 'रद्द किया जा रहा है...',
    statusReceived: 'ऑर्डर प्राप्त हुआ',
    statusAccepted: 'रेस्टोरेंट ने आपका ऑर्डर स्वीकार कर लिया',
    statusPreparing: 'आपका खाना तैयार हो रहा है',
    statusReady: 'आपका खाना तैयार है',
    statusServed: 'आपका खाना परोसा जा चुका है',
    statusRejected: 'ऑर्डर अस्वीकृत',
    statusCancelled: 'ऑर्डर रद्द',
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
    checkoutPendingNoticeTitle: 'ફક્ત મેનૂ જોવા માટે',
    checkoutPendingNoticeBody:
      'હાલમાં ટેબલ QR થી સીધો ઓર્ડર બંધ છે. કૃપા કરીને ઉપર પસંદ કરેલી વાનગીઓ તમારા વેઇટરને જણાવો.',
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
    assistancePendingNote: 'લાઇવ સ્ટાફ સહાય વિનંતી મોકલવા માટે કૃપા કરીને ડાઇનિંગ સત્ર શરૂ કરો.',
    staleMenuBanner: 'ઓફલાઇન કેશ્ડ મેનૂ બતાવેલ છે. તાજી ઉપલબ્ધતા માટે ફરી કનેક્ટ કરો.',
    liveSyncActive: 'લાઇવ મેનૂ',
    retryAction: 'ફરી પ્રયાસ કરો',
    editLabel: 'બદલો',
    removeLabel: 'દૂર કરો',
    itemsCountLabel: 'આઇટમ',
    placeOrder: 'ઓર્ડર મોકલો',
    placingOrder: 'ઓર્ડર મોકલાઈ રહ્યો છે...',
    confirmUpdatedPrices: 'નવી કિંમતો મંજૂર કરો',
    authorizeToOrder: 'ઓર્ડર કરવા ટેબલ શરૂ કરો',
    orderInstructionsPlaceholder: 'રસોડા માટે વૈકલ્પિક સૂચના...',
    diningSessionTitle: 'ડાઇનિંગ સત્ર મંજૂરી',
    waiterSessionRequiredTitle: 'વેઇટર મંજૂરી જરૂરી',
    waiterSessionRequiredBody: 'પહેલો QR ઓર્ડર મૂકતાં પહેલાં કૃપા કરીને તમારા વેઇટરને ટેબલ સત્ર શરૂ કરવા કહો.',
    checkTableStatus: 'ટેબલ સ્થિતિ તપાસો',
    enterPinTitle: 'ટેબલ પિન દાખલ કરો',
    enterPinPrompt: 'તમારા વેઇટરે આપેલો 4-અંકનો પિન દાખલ કરો.',
    verifyingSession: 'ચકાસણી ચાલુ...',
    activateSessionBtn: 'ડાઇનિંગ સત્ર શરૂ કરો',
    startDiningSessionTitle: 'ટેબલ ઓર્ડરિંગ શરૂ કરો',
    startDiningSessionBody: 'લાઇવ ઓર્ડરિંગ અને ટ્રેકિંગ માટે નીચે ટેપ કરો.',
    orderConfirmedTitle: 'ઓર્ડર મળ્યો!',
    orderConfirmedSubtitle: 'તમારો ઓર્ડર સુરક્ષિત રીતે નોંધાઈ ગયો છે. નીચે લાઇવ સ્થિતિ જુઓ.',
    myOrdersTitle: 'મારા ઓર્ડર્સ અને લાઇવ ટ્રેકિંગ',
    ordersInVisit: 'સત્રના ઓર્ડર્સ',
    refreshStatus: 'રિફ્રેશ',
    noOrdersYetTitle: 'હજી કોઈ ઓર્ડર નથી',
    noOrdersYetBody: 'મેનૂમાંથી વાનગી પસંદ કરીને તમારો પહેલો ઓર્ડર આપો.',
    orderMoreFood: 'વધુ ભોજન ઓર્ડર કરો',
    cancelOrderBtn: 'ઓર્ડર રદ કરો',
    cancellingOrder: 'રદ થઈ રહ્યું છે...',
    statusReceived: 'ઓર્ડર પ્રાપ્ત થયો',
    statusAccepted: 'રેસ્ટોરન્ટે તમારો ઓર્ડર સ્વીકાર્યો',
    statusPreparing: 'તમારું ભોજન તૈયાર થઈ રહ્યું છે',
    statusReady: 'તમારું ભોજન તૈયાર છે',
    statusServed: 'તમારું ભોજન પીરસાયું છે',
    statusRejected: 'ઓર્ડર અસ્વીકાર્ય',
    statusCancelled: 'ઓર્ડર રદ થયો',
  },
};

export function getCustomerUiMessages(language: CustomerMenuLanguage): CustomerUiMessages {
  return CUSTOMER_UI_MESSAGES[language] ?? CUSTOMER_UI_MESSAGES.en;
}
