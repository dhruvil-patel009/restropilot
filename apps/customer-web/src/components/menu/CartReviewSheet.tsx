import {
  AlertTriangle,
  Check,
  Edit3,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type {
  CartRevalidationNotice,
  CustomerCartItem,
  CustomerMenuLanguage,
  CustomerOrderingStateResponse,
  PublicTaxEstimateConfig,
} from '@restropilot/types';
import { estimateCartTotals, formatCurrencyFromPaise } from '@restropilot/utils';
import { Button, ResponsiveModal, StatusBadge } from '@restropilot/ui';
import { getCustomerUiMessages } from '../../i18n/messages';

export interface CartReviewSheetProps {
  open: boolean;
  onClose: () => void;
  lines: readonly CustomerCartItem[];
  notices: readonly CartRevalidationNotice[];
  currency: string;
  language: CustomerMenuLanguage;
  taxConfig?: PublicTaxEstimateConfig | null;
  isStaleCache: boolean;
  allowSpecialInstructions?: boolean;
  orderingStatus?: CustomerOrderingStateResponse['status'];
  orderingMessage?: string;
  orderInstructions?: string;
  onChangeOrderInstructions?: (val: string) => void;
  isSubmittingOrder?: boolean;
  submitError?: string | null;
  requiresPriceConfirm?: boolean;
  onOpenSessionAuth?: () => void;
  onSubmitOrder?: (acceptPriceChange: boolean) => void;
  onIncrement: (cartLineId: string) => void;
  onDecrement: (cartLineId: string) => void;
  onEditLine: (line: CustomerCartItem) => void;
  onRemoveLine: (cartLineId: string) => void;
  onClearCart: () => void;
  onDismissNotice: (id: string) => void;
}

export function CartReviewSheet({
  open,
  onClose,
  lines,
  notices,
  currency,
  language,
  taxConfig,
  isStaleCache,
  allowSpecialInstructions = true,
  orderingStatus,
  orderingMessage,
  orderInstructions = '',
  onChangeOrderInstructions,
  isSubmittingOrder = false,
  submitError = null,
  requiresPriceConfirm = false,
  onOpenSessionAuth,
  onSubmitOrder,
  onIncrement,
  onDecrement,
  onEditLine,
  onRemoveLine,
  onClearCart,
  onDismissNotice,
}: CartReviewSheetProps) {
  const t = getCustomerUiMessages(language);
  const totals = estimateCartTotals(lines, taxConfig);
  const isAuthorized = orderingStatus === 'AUTHORIZED';
  const needsSessionAuth =
    orderingStatus === 'READY_TO_ACTIVATE' ||
    orderingStatus === 'SESSION_REQUIRED' ||
    orderingStatus === 'PIN_REQUIRED' ||
    orderingStatus === 'INVALID_PIN';
  const canPlaceNow =
    isAuthorized && !isStaleCache && !totals.hasUnavailableItems && totals.activeItemCount > 0;

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title={t.yourCart}
      description={
        lines.length > 0
          ? `${totals.activeItemCount} ${t.itemsCountLabel}`
          : undefined
      }
    >
      <div className="space-y-4">
        {isStaleCache ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.staleMenuBanner}</span>
          </div>
        ) : null}

        {notices.length > 0 ? (
          <div className="space-y-2" aria-label="Cart menu updates">
            {notices.map((notice) => (
              <div
                key={notice.id}
                className="flex items-start justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50/90 p-2.5 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{notice.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onDismissNotice(notice.id)}
                  aria-label="Dismiss alert"
                  className="shrink-0 p-0.5 hover:opacity-70"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {lines.length === 0 ? (
          <div className="rounded-2xl border border-dashed bg-muted/20 p-8 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <ShoppingBag className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="font-heading text-base font-bold">{t.cartEmptyTitle}</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">{t.cartEmptyDesc}</p>
            <Button type="button" variant="secondary" onClick={onClose}>
              {t.continueBrowsing}
            </Button>
          </div>
        ) : (
          <>
            <div className="divide-y rounded-2xl border bg-card">
              {lines.map((line) => {
                const isBlocked =
                  line.statusFlag === 'UNAVAILABLE' ||
                  line.statusFlag === 'INVALID_CUSTOMIZATION';
                return (
                  <div
                    key={line.cartLineId}
                    className={`space-y-2.5 p-3.5 ${isBlocked ? 'bg-red-50/40 dark:bg-red-950/20' : ''}`}
                  >
                    <div className="flex items-start gap-3">
                      {line.imageUrl ? (
                        <img
                          src={line.imageUrl}
                          alt={line.itemName}
                          loading="lazy"
                          className="h-14 w-14 shrink-0 rounded-xl object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-amber-500/25 bg-gradient-to-br from-amber-500/15 via-card to-emerald-500/15 text-amber-500">
                          <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
                          <span className="mt-0.5 text-[9px] font-bold uppercase text-foreground/75">
                            {line.itemName.slice(0, 2)}
                          </span>
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-heading text-sm font-bold text-foreground">
                            {line.itemName}
                          </p>
                          <span className="shrink-0 font-heading text-sm font-bold text-foreground">
                            {formatCurrencyFromPaise(
                              line.lineUnitTotalPaise * line.quantity,
                              currency
                            )}
                          </span>
                        </div>

                        {line.variantName ? (
                          <p className="text-xs font-medium text-muted-foreground">
                            {line.variantName}
                          </p>
                        ) : null}

                        {line.addons.length > 0 ? (
                          <p className="text-xs text-muted-foreground">
                            + {line.addons.map((a) => a.name).join(', ')}
                          </p>
                        ) : null}

                        {line.instructions ? (
                          <p className="text-xs italic text-muted-foreground">
                            “{line.instructions}”
                          </p>
                        ) : null}

                        {line.statusFlag !== 'OK' && line.statusReason ? (
                          <StatusBadge
                            label={line.statusReason}
                            tone={line.statusFlag === 'PRICE_CHANGED' ? 'warning' : 'error'}
                          />
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onEditLine(line)}
                        >
                          <Edit3 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          {t.editLabel}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onRemoveLine(line.cartLineId)}
                        >
                          <Trash2 className="mr-1 h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                          {t.removeLabel}
                        </Button>
                      </div>

                      <div className="inline-flex items-center rounded-lg border bg-background">
                        <button
                          type="button"
                          onClick={() => onDecrement(line.cartLineId)}
                          aria-label={`Decrease quantity for ${line.itemName}`}
                          className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[28px] text-center text-xs font-bold">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onIncrement(line.cartLineId)}
                          aria-label={`Increase quantity for ${line.itemName}`}
                          className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pricing Totals & Optional GST Estimate */}
            {/* Optional Kitchen Instructions */}
            {allowSpecialInstructions && onChangeOrderInstructions ? (
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  {t.specialInstructions}
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={orderInstructions}
                  onChange={(e) => onChangeOrderInstructions(e.target.value)}
                  placeholder={t.orderInstructionsPlaceholder}
                  className="mt-1 w-full rounded-xl border bg-background p-2.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            ) : null}

            {/* Totals & Tax Summary */}
            <div className="space-y-2 rounded-2xl border bg-muted/25 p-4 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>{t.subtotal}</span>
                <span className="font-semibold text-foreground">
                  {formatCurrencyFromPaise(totals.subtotalPaise, currency)}
                </span>
              </div>

              {totals.estimatedTaxPaise !== null ? (
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>
                    {t.estimatedTax}{' '}
                    {taxConfig?.taxInclusive ? `(${t.taxIncludedNote})` : ''}
                  </span>
                  <span>{formatCurrencyFromPaise(totals.estimatedTaxPaise, currency)}</span>
                </div>
              ) : null}

              <div className="flex justify-between border-t pt-2 font-heading text-base font-extrabold text-foreground">
                <span>{t.estimatedTotal}</span>
                <span>{formatCurrencyFromPaise(totals.estimatedTotalPaise, currency)}</span>
              </div>
            </div>

            {submitError ? (
              <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            ) : null}

            {/* Contextual Checkout / Authorization / Browse-only Footer */}
            {!isAuthorized && !needsSessionAuth ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200 space-y-1">
                <p className="flex items-center gap-1.5 font-heading font-bold">
                  <Sparkles className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  {orderingMessage ? orderingMessage : t.checkoutPendingNoticeTitle}
                </p>
                <p className="leading-relaxed opacity-90">{t.checkoutPendingNoticeBody}</p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={onClearCart} disabled={isSubmittingOrder}>
                {t.clearCart}
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" onClick={onClose} disabled={isSubmittingOrder}>
                  {t.continueBrowsing}
                </Button>
                {needsSessionAuth && onOpenSessionAuth ? (
                  <Button
                    type="button"
                    variant="glow"
                    onClick={onOpenSessionAuth}
                  >
                    <ShieldCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    {t.authorizeToOrder}
                  </Button>
                ) : isAuthorized && onSubmitOrder ? (
                  <Button
                    type="button"
                    variant="glow"
                    disabled={!canPlaceNow || isSubmittingOrder}
                    onClick={() => onSubmitOrder(requiresPriceConfirm)}
                  >
                    <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    {isSubmittingOrder
                      ? t.placingOrder
                      : requiresPriceConfirm
                        ? t.confirmUpdatedPrices
                        : `${t.placeOrder} · ${formatCurrencyFromPaise(totals.estimatedTotalPaise, currency)}`}
                  </Button>
                ) : null}
              </div>
            </div>
          </>
        )}
      </div>
    </ResponsiveModal>
  );
}
