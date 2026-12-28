import * as React from 'react';
import { useParams } from 'react-router-dom';
import { fetchCustomerBillPreview } from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type {
  CustomerCartItem,
  CustomerMenuLanguage,
  MenuDietaryTag,
  PublicCustomerBillPreview,
  PublicMenuItem,
  ServiceRequestType,
} from '@restropilot/types';
import {
  createClientIdempotencyKey,
  estimateCartTotals,
  isRestaurantOpenAt,
} from '@restropilot/utils';
import { Toast } from '@restropilot/ui';
import {
  DietaryFilterSheet,
  LanguageSelectorSheet,
  type MenuSortOrder,
  RestaurantInfoSheet,
} from '../components/menu/InfoAndLanguageSheets';
import { CustomerMenuHome } from '../components/menu/CustomerMenuHome';
import {
  PublicMenuStatusScreen,
  QrLoadingScreen,
} from '../components/menu/MenuStateScreens';
import { DishDetailBottomSheet } from '../components/menu/DishDetailBottomSheet';
import { CartReviewSheet } from '../components/menu/CartReviewSheet';
import { WelcomeExperienceView } from '../components/menu/WelcomeExperienceView';
import { DiningSessionModal } from '../components/menu/DiningSessionModal';
import { CustomerOrderTrackingSheet } from '../components/menu/CustomerOrderTrackingSheet';
import { usePublicCustomerMenu } from '../services/publicMenuService';
import {
  CustomerOrderApiError,
  customerOrderingTransport,
  useCustomerOrderingSession,
} from '../services/customerOrderingService';
import {
  type AddCartSelectionInput,
  useCustomerCartStore,
} from '../stores/useCustomerCartStore';

const LANG_PREF_PREFIX = 'restropilot_customer_lang_v1:';

function readStoredLanguage(
  publicSlug: string,
  supported: readonly CustomerMenuLanguage[],
  fallback: CustomerMenuLanguage
): CustomerMenuLanguage {
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = window.localStorage.getItem(`${LANG_PREF_PREFIX}${publicSlug}`);
    if (stored === 'en' || stored === 'hi' || stored === 'gu') {
      if (supported.includes(stored)) return stored;
    }
  } catch {
    // Ignore storage read failures
  }
  return fallback;
}

export function CustomerQrLandingPage() {
  const { token = '' } = useParams<{ token?: string }>();
  const { data, isLoading, isError, refetch } = usePublicCustomerMenu(token);

  const [welcomeDismissed, setWelcomeDismissed] = React.useState(false);
  const [language, setLanguage] = React.useState<CustomerMenuLanguage>('en');
  const [languageInitializedForSlug, setLanguageInitializedForSlug] = React.useState('');

  const [selectedDish, setSelectedDish] = React.useState<PublicMenuItem | null>(null);
  const [editingCartLine, setEditingCartLine] = React.useState<CustomerCartItem | null>(null);
  const [cartOpen, setCartOpen] = React.useState(false);
  const [infoOpen, setInfoOpen] = React.useState(false);
  const [languageModalOpen, setLanguageModalOpen] = React.useState(false);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [sessionModalOpen, setSessionModalOpen] = React.useState(false);
  const [trackingOpen, setTrackingOpen] = React.useState(false);
  const [justConfirmedOrderNumber, setJustConfirmedOrderNumber] = React.useState<string | null>(null);

  const [selectedDietaryTags, setSelectedDietaryTags] = React.useState<MenuDietaryTag[]>([]);
  const [availableOnly, setAvailableOnly] = React.useState(false);
  const [sortOrder, setSortOrder] = React.useState<MenuSortOrder>('default');

  // Checkout submission state with client idempotency key per cart revision
  const [orderInstructions, setOrderInstructions] = React.useState('');
  const [checkoutIdemKey, setCheckoutIdemKey] = React.useState(() =>
    createClientIdempotencyKey('qr')
  );
  const [isSubmittingOrder, setIsSubmittingOrder] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [requiresPriceConfirm, setRequiresPriceConfirm] = React.useState(false);
  const [sendingRequest, setSendingRequest] = React.useState<ServiceRequestType | null>(null);
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  const cartLines = useCustomerCartStore((s) => s.lines);
  const cartNotices = useCustomerCartStore((s) => s.notices);
  const setCartContext = useCustomerCartStore((s) => s.setContext);
  const addOrMergeItem = useCustomerCartStore((s) => s.addOrMergeItem);
  const updateLineCustomization = useCustomerCartStore((s) => s.updateLineCustomization);
  const incrementQuantity = useCustomerCartStore((s) => s.incrementQuantity);
  const decrementQuantity = useCustomerCartStore((s) => s.decrementQuantity);
  const removeItem = useCustomerCartStore((s) => s.removeItem);
  const clearCart = useCustomerCartStore((s) => s.clearCart);
  const dismissNotice = useCustomerCartStore((s) => s.dismissNotice);
  const revalidateWithMenu = useCustomerCartStore((s) => s.revalidateWithMenu);
  const prepareDay10OrderPayload = useCustomerCartStore((s) => s.prepareDay10OrderPayload);

  const payload = data?.payload;
  const restaurant = payload?.restaurant;
  const table = payload?.table;

  const ordering = useCustomerOrderingSession(
    token,
    restaurant?.publicKey ?? '',
    table?.publicTableKey ?? '',
    Boolean(payload?.status === 'VALID' && restaurant && table)
  );

  // Rotate checkout idempotency key when cart items change after a non-replay edit
  React.useEffect(() => {
    setCheckoutIdemKey(createClientIdempotencyKey('qr'));
    setRequiresPriceConfirm(false);
    setSubmitError(null);
  }, [cartLines, orderInstructions]);

  React.useEffect(() => {
    if (!restaurant || languageInitializedForSlug === restaurant.publicSlug) return;
    const preferred = readStoredLanguage(
      restaurant.publicSlug,
      restaurant.supportedLanguages,
      restaurant.defaultLanguage
    );
    setLanguage(preferred);
    setLanguageInitializedForSlug(restaurant.publicSlug);
  }, [restaurant, languageInitializedForSlug]);

  const handleLanguageChange = (nextLang: CustomerMenuLanguage) => {
    setLanguage(nextLang);
    if (restaurant && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(`${LANG_PREF_PREFIX}${restaurant.publicSlug}`, nextLang);
      } catch {
        // Ignore storage errors
      }
    }
  };

  React.useEffect(() => {
    if (payload?.status === 'VALID' && restaurant && table) {
      setCartContext(restaurant.publicKey, table.publicTableKey);
      revalidateWithMenu(payload);
    }
  }, [payload, restaurant, table, setCartContext, revalidateWithMenu]);

  const [billPreview, setBillPreview] = React.useState<PublicCustomerBillPreview | null>(null);

  const refreshBillPreview = React.useCallback(async () => {
    const credToken = ordering.storedCred?.sessionToken ?? ordering.orderingState?.sessionToken;
    if (!credToken || ordering.orderingState?.status !== 'AUTHORIZED') return;
    const preview = await fetchCustomerBillPreview(getSupabaseEnv(import.meta.env), {
      qrToken: token,
      credToken,
    });
    setBillPreview(preview);
  }, [ordering.orderingState?.sessionToken, ordering.orderingState?.status, ordering.storedCred?.sessionToken, token]);

  React.useEffect(() => {
    if (trackingOpen) {
      void refreshBillPreview();
    }
  }, [trackingOpen, refreshBillPreview]);

  if (isLoading) {
    return <QrLoadingScreen />;
  }

  if (isError || !data || !payload) {
    return (
      <PublicMenuStatusScreen
        status="INVALID"
        message="Unable to load restaurant menu right now. Please check your connection and try again."
        isNetworkFailure
        onRetry={() => void refetch()}
      />
    );
  }

  if (payload.status !== 'VALID' || !restaurant || !table) {
    return (
      <PublicMenuStatusScreen
        status={payload.status}
        message={payload.message}
        language={language}
        isNetworkFailure={data.isNetworkFailure}
        onRetry={() => void refetch()}
      />
    );
  }

  const isRestaurantOpen = isRestaurantOpenAt(
    payload.weeklyHours ?? [],
    payload.specialHours ?? [],
    restaurant.timezone
  );

  const totals = estimateCartTotals(cartLines, restaurant.taxEstimateConfig);
  const trackedOrders = ordering.orderingState?.sessionData?.orders ?? [];
  const activeServiceRequests = ordering.orderingState?.sessionData?.serviceRequests ?? [];

  const handleConfirmDish = (selection: AddCartSelectionInput, editingId?: string) => {
    if (editingId) {
      updateLineCustomization(editingId, selection);
    } else {
      addOrMergeItem(selection);
    }
    setEditingCartLine(null);
  };

  const handleToggleDietaryTag = (tag: MenuDietaryTag) => {
    setSelectedDietaryTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleEditCartLine = (line: CustomerCartItem) => {
    const found = (payload.items ?? []).find((i) => i.id === line.menuItemId) ?? null;
    if (!found) return;
    setCartOpen(false);
    setEditingCartLine(line);
    setSelectedDish(found);
  };

  const handleSubmitOrder = async (acceptPriceChange: boolean) => {
    if (isSubmittingOrder || data.isStaleCache) return;
    const credToken = ordering.storedCred?.sessionToken ?? ordering.orderingState?.sessionToken;
    if (!credToken || ordering.orderingState?.status !== 'AUTHORIZED') {
      setSessionModalOpen(true);
      return;
    }

    setIsSubmittingOrder(true);
    setSubmitError(null);
    try {
      const prepared = prepareDay10OrderPayload({
        qrToken: token,
        language,
        isStaleData: data.isStaleCache,
        menuRevision: payload.menuRevision ?? null,
        taxConfig: restaurant.taxEstimateConfig,
      });

      const res = await customerOrderingTransport.submitCustomerOrder({
        ...prepared,
        sessionToken: credToken,
        customerInstructions: orderInstructions.trim(),
        idempotencyKey: checkoutIdemKey,
        acceptPriceChange,
      });

      // Clear cart strictly after confirmed backend order persistence
      clearCart();
      setOrderInstructions('');
      setRequiresPriceConfirm(false);
      setCheckoutIdemKey(createClientIdempotencyKey('qr'));
      setJustConfirmedOrderNumber(res.order.order_number);
      setCartOpen(false);
      await ordering.invalidateTracking();
      setTrackingOpen(true);
    } catch (err) {
      if (err instanceof CustomerOrderApiError) {
        if (err.code === 'PRICE_CHANGED') {
          setRequiresPriceConfirm(true);
          setSubmitError(err.message);
          void refetch();
        } else if (err.code === 'ITEM_UNAVAILABLE') {
          setSubmitError(err.message);
          void refetch();
        } else if (err.code === 'SESSION_EXPIRED') {
          ordering.clearCredential();
          setCartOpen(false);
          setSessionModalOpen(true);
        } else {
          setSubmitError(err.message);
        }
      } else {
        setSubmitError(err instanceof Error ? err.message : 'Unable to submit order.');
      }
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleSendServiceRequest = async (requestType: ServiceRequestType) => {
    const credToken = ordering.storedCred?.sessionToken ?? ordering.orderingState?.sessionToken;
    if (!credToken || ordering.orderingState?.status !== 'AUTHORIZED') {
      setSessionModalOpen(true);
      return;
    }
    setSendingRequest(requestType);
    try {
      const res = await customerOrderingTransport.sendCustomerServiceRequest(
        token,
        credToken,
        requestType
      );
      await ordering.invalidateTracking();
      setToast({
        title: res.duplicate ? 'Request already active' : 'Request sent to staff',
        desc:
          requestType === 'REQUEST_BILL'
            ? 'Your server has been alerted for bill preparation.'
            : 'Our team has been notified for your table.',
        tone: 'success',
      });
    } catch (err) {
      if (err instanceof CustomerOrderApiError && err.code === 'SESSION_EXPIRED') {
        ordering.clearCredential();
        setSessionModalOpen(true);
      } else {
        setToast({
          title: 'Request could not be sent',
          desc: err instanceof Error ? err.message : 'Try again shortly.',
          tone: 'error',
        });
      }
    } finally {
      setSendingRequest(null);
    }
  };

  const handleCancelOrder = async (orderId: string, reason: string) => {
    const credToken = ordering.storedCred?.sessionToken ?? ordering.orderingState?.sessionToken;
    if (!credToken) throw new Error('Dining session expired.');
    await customerOrderingTransport.cancelCustomerOrder(token, credToken, orderId, reason);
    await ordering.invalidateTracking();
    setToast({
      title: 'Order cancelled',
      desc: 'Your order cancellation was recorded cleanly.',
      tone: 'info',
    });
  };

  const showWelcome = restaurant.showWelcomeScreen && !welcomeDismissed;

  return (
    <>
      {showWelcome ? (
        <WelcomeExperienceView
          menuData={payload}
          isRestaurantOpen={isRestaurantOpen}
          language={language}
          onSelectLanguage={handleLanguageChange}
          onExploreMenu={() => setWelcomeDismissed(true)}
          onOpenRestaurantInfo={() => setInfoOpen(true)}
        />
      ) : (
        <CustomerMenuHome
          menuData={payload}
          isRestaurantOpen={isRestaurantOpen}
          isStaleCache={data.isStaleCache}
          language={language}
          cartLines={cartLines}
          cartNotices={cartNotices}
          cartSubtotalPaise={totals.subtotalPaise}
          cartItemCount={totals.activeItemCount}
          onRefreshMenu={() => void refetch()}
          onOpenLanguageModal={() => setLanguageModalOpen(true)}
          onOpenInfoModal={() => setInfoOpen(true)}
          onOpenFilterModal={() => setFilterOpen(true)}
          onOpenCart={() => setCartOpen(true)}
          onOpenOrders={() => {
            setJustConfirmedOrderNumber(null);
            setTrackingOpen(true);
          }}
          onOpenSessionModal={() => setSessionModalOpen(true)}
          trackedOrdersCount={trackedOrders.length}
          orderingState={ordering.orderingState}
          activeServiceRequests={activeServiceRequests}
          onSendServiceRequest={(type) => void handleSendServiceRequest(type)}
          sendingServiceRequest={sendingRequest}
          onSelectDish={(item) => {
            setEditingCartLine(null);
            setSelectedDish(item);
          }}
          selectedDietaryTags={selectedDietaryTags}
          availableOnly={availableOnly}
          sortOrder={sortOrder}
          onClearAllFilters={() => {
            setSelectedDietaryTags([]);
            setAvailableOnly(false);
            setSortOrder('default');
          }}
        />
      )}

      <DishDetailBottomSheet
        open={Boolean(selectedDish)}
        onClose={() => {
          setSelectedDish(null);
          setEditingCartLine(null);
        }}
        item={selectedDish}
        editingLine={editingCartLine}
        addonGroups={payload.addonGroups ?? []}
        schedules={payload.schedules ?? []}
        currency={restaurant.currency}
        timezone={restaurant.timezone}
        language={language}
        allowSpecialInstructions={restaurant.allowSpecialInstructions}
        onConfirmSelection={handleConfirmDish}
      />

      <CartReviewSheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        lines={cartLines}
        notices={cartNotices}
        currency={restaurant.currency}
        language={language}
        taxConfig={restaurant.taxEstimateConfig}
        isStaleCache={data.isStaleCache}
        allowSpecialInstructions={restaurant.allowSpecialInstructions}
        orderingStatus={ordering.orderingState?.status}
        orderingMessage={ordering.orderingState?.message}
        orderInstructions={orderInstructions}
        onChangeOrderInstructions={setOrderInstructions}
        isSubmittingOrder={isSubmittingOrder}
        submitError={submitError}
        requiresPriceConfirm={requiresPriceConfirm}
        onOpenSessionAuth={() => {
          setCartOpen(false);
          setSessionModalOpen(true);
        }}
        onSubmitOrder={(acceptPrice) => void handleSubmitOrder(acceptPrice)}
        onIncrement={incrementQuantity}
        onDecrement={decrementQuantity}
        onEditLine={handleEditCartLine}
        onRemoveLine={removeItem}
        onClearCart={clearCart}
        onDismissNotice={dismissNotice}
      />

      <DiningSessionModal
        open={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        language={language}
        tableDisplayName={table.displayName}
        orderingState={ordering.orderingState}
        onActivateSession={ordering.activateSession}
        onRefreshState={() => void ordering.stateQuery.refetch()}
        onAuthorized={() => {
          setSessionModalOpen(false);
          if (cartLines.length > 0) {
            setCartOpen(true);
          }
        }}
      />

      <CustomerOrderTrackingSheet
        open={trackingOpen}
        onClose={() => setTrackingOpen(false)}
        restaurantName={restaurant.publicName}
        tableDisplayName={table.displayName}
        sessionCode={ordering.orderingState?.sessionCode ?? ordering.storedCred?.sessionCode}
        language={language}
        orders={trackedOrders}
        billPreview={billPreview}
        justConfirmedOrderNumber={justConfirmedOrderNumber}
        isRefreshing={ordering.stateQuery.isFetching}
        onRefresh={() => {
          void ordering.stateQuery.refetch();
          void refreshBillPreview();
        }}
        onOrderMore={() => setTrackingOpen(false)}
        onCancelOrder={handleCancelOrder}
      />

      <RestaurantInfoSheet
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        menuData={payload}
        isRestaurantOpen={isRestaurantOpen}
        language={language}
        activeRequests={activeServiceRequests}
        canRequestAssistance={ordering.orderingState?.status !== 'ORDERING_DISABLED' && Boolean(ordering.orderingState)}
        onSendAssistanceRequest={(type) => void handleSendServiceRequest(type)}
      />

      <LanguageSelectorSheet
        open={languageModalOpen}
        onClose={() => setLanguageModalOpen(false)}
        supportedLanguages={restaurant.supportedLanguages}
        currentLanguage={language}
        onSelectLanguage={handleLanguageChange}
      />

      <DietaryFilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        language={language}
        selectedDietaryTags={selectedDietaryTags}
        onToggleDietaryTag={handleToggleDietaryTag}
        availableOnly={availableOnly}
        onChangeAvailableOnly={setAvailableOnly}
        sortOrder={sortOrder}
        onChangeSortOrder={setSortOrder}
        onReset={() => {
          setSelectedDietaryTags([]);
          setAvailableOnly(false);
          setSortOrder('default');
        }}
      />

      {toast ? (
        <div className="fixed bottom-20 right-4 z-50">
          <Toast
            title={toast.title}
            description={toast.desc}
            tone={toast.tone}
            onClose={() => setToast(null)}
          />
        </div>
      ) : null}
    </>
  );
}
