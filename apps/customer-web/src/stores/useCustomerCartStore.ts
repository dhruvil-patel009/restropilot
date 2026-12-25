import { create } from 'zustand';
import type {
  CartOrderPreparationPayload,
  CartRevalidationNotice,
  CustomerCartAddonSnapshot,
  CustomerCartItem,
  CustomerMenuLanguage,
  PublicCustomerMenuPayload,
} from '@restropilot/types';
import {
  buildCartCustomizationSignature,
  estimateCartTotals,
  revalidateCustomerCart,
} from '@restropilot/utils';

const CART_STORAGE_PREFIX = 'restropilot_cart_v2:';

function getStorageKey(restaurantKey: string, tableKey: string): string {
  return `${CART_STORAGE_PREFIX}${restaurantKey}:${tableKey}`;
}

function readStoredLines(restaurantKey: string, tableKey: string): CustomerCartItem[] {
  if (typeof window === 'undefined' || !restaurantKey || !tableKey) return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(restaurantKey, tableKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as CustomerCartItem[]) : [];
  } catch {
    return [];
  }
}

function writeStoredLines(
  restaurantKey: string,
  tableKey: string,
  lines: CustomerCartItem[]
): void {
  if (typeof window === 'undefined' || !restaurantKey || !tableKey) return;
  try {
    window.localStorage.setItem(getStorageKey(restaurantKey, tableKey), JSON.stringify(lines));
  } catch {
    // Ignore storage quota errors
  }
}

export interface AddCartSelectionInput {
  menuItemId: string;
  itemName: string;
  imageUrl: string | null;
  variantId: string | null;
  variantName: string | null;
  addons: CustomerCartAddonSnapshot[];
  instructions: string;
  quantity: number;
  unitPricePaise: number;
  addonsTotalPaise: number;
  taxRateBpsOverride: number | null;
}

interface CustomerCartStoreState {
  restaurantKey: string;
  tableKey: string;
  lines: CustomerCartItem[];
  notices: CartRevalidationNotice[];
  setContext: (restaurantKey: string, tableKey: string) => void;
  addOrMergeItem: (input: AddCartSelectionInput) => void;
  updateLineCustomization: (cartLineId: string, next: AddCartSelectionInput) => void;
  incrementQuantity: (cartLineId: string) => void;
  decrementQuantity: (cartLineId: string) => void;
  removeItem: (cartLineId: string) => void;
  clearCart: () => void;
  dismissNotice: (noticeId: string) => void;
  clearNotices: () => void;
  revalidateWithMenu: (payload: PublicCustomerMenuPayload) => void;
  prepareDay10OrderPayload: (input: {
    qrToken: string;
    language: CustomerMenuLanguage;
    isStaleData: boolean;
    menuRevision: number | null;
    taxConfig?: { gstEnabled: boolean; taxRateBps: number; taxInclusive: boolean } | null;
  }) => CartOrderPreparationPayload;
}

export const useCustomerCartStore = create<CustomerCartStoreState>((set, get) => ({
  restaurantKey: '',
  tableKey: '',
  lines: [],
  notices: [],

  setContext: (restaurantKey, tableKey) => {
    const cur = get();
    if (cur.restaurantKey === restaurantKey && cur.tableKey === tableKey) {
      return;
    }
    const stored = readStoredLines(restaurantKey, tableKey);
    set({
      restaurantKey,
      tableKey,
      lines: stored,
      notices: [],
    });
  },

  addOrMergeItem: (input) => {
    const { restaurantKey, tableKey, lines } = get();
    if (!restaurantKey || !tableKey) return;

    const cleanInstructions = input.instructions.trim();
    const signature = buildCartCustomizationSignature({
      menuItemId: input.menuItemId,
      variantId: input.variantId,
      addonIds: input.addons.map((a) => a.addonId),
      instructions: cleanInstructions,
    });
    const lineUnitTotalPaise = input.unitPricePaise + input.addonsTotalPaise;

    const existingIdx = lines.findIndex((l) => l.cartLineId === signature);
    let nextLines: CustomerCartItem[];

    if (existingIdx >= 0) {
      nextLines = lines.map((line, idx) =>
        idx === existingIdx
          ? {
              ...line,
              quantity: Math.min(99, line.quantity + Math.max(1, input.quantity)),
              unitPricePaise: input.unitPricePaise,
              addonsTotalPaise: input.addonsTotalPaise,
              lineUnitTotalPaise,
              statusFlag: 'OK',
              statusReason: undefined,
            }
          : line
      );
    } else {
      nextLines = [
        ...lines,
        {
          cartLineId: signature,
          menuItemId: input.menuItemId,
          itemName: input.itemName,
          imageUrl: input.imageUrl,
          variantId: input.variantId,
          variantName: input.variantName,
          addons: input.addons,
          instructions: cleanInstructions,
          quantity: Math.max(1, Math.min(99, input.quantity)),
          unitPricePaise: input.unitPricePaise,
          addonsTotalPaise: input.addonsTotalPaise,
          lineUnitTotalPaise,
          taxRateBpsOverride: input.taxRateBpsOverride,
          statusFlag: 'OK',
        },
      ];
    }

    writeStoredLines(restaurantKey, tableKey, nextLines);
    set({ lines: nextLines });
  },

  updateLineCustomization: (cartLineId, next) => {
    const { restaurantKey, tableKey, lines } = get();
    if (!restaurantKey || !tableKey) return;

    const cleanInstructions = next.instructions.trim();
    const nextSignature = buildCartCustomizationSignature({
      menuItemId: next.menuItemId,
      variantId: next.variantId,
      addonIds: next.addons.map((a) => a.addonId),
      instructions: cleanInstructions,
    });
    const lineUnitTotalPaise = next.unitPricePaise + next.addonsTotalPaise;

    const filteredWithoutOld = lines.filter((l) => l.cartLineId !== cartLineId);
    const mergeIdx = filteredWithoutOld.findIndex((l) => l.cartLineId === nextSignature);

    let nextLines: CustomerCartItem[];
    if (mergeIdx >= 0) {
      nextLines = filteredWithoutOld.map((line, idx) =>
        idx === mergeIdx
          ? {
              ...line,
              quantity: Math.min(99, line.quantity + Math.max(1, next.quantity)),
              unitPricePaise: next.unitPricePaise,
              addonsTotalPaise: next.addonsTotalPaise,
              lineUnitTotalPaise,
              statusFlag: 'OK',
              statusReason: undefined,
            }
          : line
      );
    } else {
      const updatedEntry: CustomerCartItem = {
        cartLineId: nextSignature,
        menuItemId: next.menuItemId,
        itemName: next.itemName,
        imageUrl: next.imageUrl,
        variantId: next.variantId,
        variantName: next.variantName,
        addons: next.addons,
        instructions: cleanInstructions,
        quantity: Math.max(1, Math.min(99, next.quantity)),
        unitPricePaise: next.unitPricePaise,
        addonsTotalPaise: next.addonsTotalPaise,
        lineUnitTotalPaise,
        taxRateBpsOverride: next.taxRateBpsOverride,
        statusFlag: 'OK',
      };
      nextLines = [...filteredWithoutOld, updatedEntry];
    }

    writeStoredLines(restaurantKey, tableKey, nextLines);
    set({ lines: nextLines });
  },

  incrementQuantity: (cartLineId) => {
    const { restaurantKey, tableKey, lines } = get();
    const nextLines = lines.map((line) =>
      line.cartLineId === cartLineId
        ? { ...line, quantity: Math.min(99, line.quantity + 1) }
        : line
    );
    writeStoredLines(restaurantKey, tableKey, nextLines);
    set({ lines: nextLines });
  },

  decrementQuantity: (cartLineId) => {
    const { restaurantKey, tableKey, lines } = get();
    const nextLines = lines
      .map((line) =>
        line.cartLineId === cartLineId ? { ...line, quantity: line.quantity - 1 } : line
      )
      .filter((line) => line.quantity > 0);
    writeStoredLines(restaurantKey, tableKey, nextLines);
    set({ lines: nextLines });
  },

  removeItem: (cartLineId) => {
    const { restaurantKey, tableKey, lines, notices } = get();
    const nextLines = lines.filter((line) => line.cartLineId !== cartLineId);
    const nextNotices = notices.filter((n) => n.cartLineId !== cartLineId);
    writeStoredLines(restaurantKey, tableKey, nextLines);
    set({ lines: nextLines, notices: nextNotices });
  },

  clearCart: () => {
    const { restaurantKey, tableKey } = get();
    writeStoredLines(restaurantKey, tableKey, []);
    set({ lines: [], notices: [] });
  },

  dismissNotice: (noticeId) => {
    set((state) => ({
      notices: state.notices.filter((n) => n.id !== noticeId),
    }));
  },

  clearNotices: () => set({ notices: [] }),

  revalidateWithMenu: (payload) => {
    if (payload.status !== 'VALID' || !payload.restaurant || !payload.table) {
      return;
    }
    const cur = get();
    const rKey = payload.restaurant.publicKey;
    const tKey = payload.table.publicTableKey;

    const currentLines =
      cur.restaurantKey === rKey && cur.tableKey === tKey
        ? cur.lines
        : readStoredLines(rKey, tKey);

    if (currentLines.length === 0) {
      set({ restaurantKey: rKey, tableKey: tKey, lines: [], notices: [] });
      return;
    }

    const result = revalidateCustomerCart({
      lines: currentLines,
      items: (payload.items ?? []).map((item) => ({
        id: item.id,
        name: item.name,
        basePricePaise: item.basePricePaise,
        promoPricePaise: item.promoPricePaise,
        availabilityStatus: item.availabilityStatus,
        taxRateBpsOverride: item.taxRateBpsOverride,
        scheduleIds: item.scheduleIds,
        images: item.images,
        variants: item.variants,
        addonGroupLinks: item.addonGroupLinks,
      })),
      addonGroups: payload.addonGroups ?? [],
      schedules: payload.schedules ?? [],
      timezone: payload.restaurant.timezone,
    });

    writeStoredLines(rKey, tKey, result.lines);
    set({
      restaurantKey: rKey,
      tableKey: tKey,
      lines: result.lines as CustomerCartItem[],
      notices: result.notices as CartRevalidationNotice[],
    });
  },

  prepareDay10OrderPayload: (input) => {
    const { restaurantKey, tableKey, lines } = get();
    const totals = estimateCartTotals(lines, input.taxConfig);
    return {
      qrToken: input.qrToken,
      restaurantPublicKey: restaurantKey,
      tablePublicKey: tableKey,
      language: input.language,
      menuRevision: input.menuRevision,
      isStaleData: input.isStaleData,
      items: lines
        .filter((l) => l.statusFlag !== 'UNAVAILABLE' && l.statusFlag !== 'INVALID_CUSTOMIZATION')
        .map((l) => ({
          menuItemId: l.menuItemId,
          variantId: l.variantId,
          addonIds: l.addons.map((a) => a.addonId),
          quantity: l.quantity,
          specialInstructions: l.instructions,
          clientEstimatedUnitPaise: l.lineUnitTotalPaise,
        })),
      estimatedSubtotalPaise: totals.subtotalPaise,
      estimatedTaxPaise: totals.estimatedTaxPaise,
      estimatedTotalPaise: totals.estimatedTotalPaise,
    };
  },
}));
