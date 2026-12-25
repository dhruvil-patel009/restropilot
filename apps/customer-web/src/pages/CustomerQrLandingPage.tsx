import * as React from 'react';
import { useParams } from 'react-router-dom';
import type {
  CustomerCartItem,
  CustomerMenuLanguage,
  MenuDietaryTag,
  PublicMenuItem,
} from '@restropilot/types';
import { estimateCartTotals, isRestaurantOpenAt } from '@restropilot/utils';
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
import { usePublicCustomerMenu } from '../services/publicMenuService';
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

  const [selectedDietaryTags, setSelectedDietaryTags] = React.useState<MenuDietaryTag[]>([]);
  const [availableOnly, setAvailableOnly] = React.useState(false);
  const [sortOrder, setSortOrder] = React.useState<MenuSortOrder>('default');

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

  const payload = data?.payload;
  const restaurant = payload?.restaurant;
  const table = payload?.table;

  // Bind persisted language preference per restaurant cleanly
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

  // Isolate and revalidate client cart whenever restaurant/table/menu payload updates
  React.useEffect(() => {
    if (payload?.status === 'VALID' && restaurant && table) {
      setCartContext(restaurant.publicKey, table.publicTableKey);
      revalidateWithMenu(payload);
    }
  }, [payload, restaurant, table, setCartContext, revalidateWithMenu]);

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
        onIncrement={incrementQuantity}
        onDecrement={decrementQuantity}
        onEditLine={handleEditCartLine}
        onRemoveLine={removeItem}
        onClearCart={clearCart}
        onDismissNotice={dismissNotice}
      />

      <RestaurantInfoSheet
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        menuData={payload}
        isRestaurantOpen={isRestaurantOpen}
        language={language}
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
    </>
  );
}
