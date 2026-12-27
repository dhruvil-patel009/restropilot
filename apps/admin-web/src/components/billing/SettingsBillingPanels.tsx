import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createRestroPilotSupabaseClient,
  updateBillingSettingsRpc,
  updateRestaurantPaymentSettingsSecureRpc,
  upsertReceiptTemplateRpc,
} from '@restropilot/api-client';
import { useAuth, useTenant } from '@restropilot/auth';
import { getSupabaseEnv } from '@restropilot/config';
import {
  INDIAN_GST_STATE_CODES,
  INVOICE_ROUNDING_MODES,
  PAYMENT_METHODS,
  RECEIPT_PRINT_FORMATS,
  type InvoiceRoundingMode,
  type PaymentMethod,
  type ReceiptPrintFormat,
} from '@restropilot/types';
import { buildUpiPaymentUriString, DEFAULT_BILLING_SETTINGS } from '@restropilot/utils';
import { billingSettingsFormSchema, paymentSettingsFormSchema } from '@restropilot/validation';
import {
  Button,
  PreferenceToggle,
  SelectControl,
  SettingsSection,
  StatusBadge,
  UpiQrPaymentCard,
} from '@restropilot/ui';
import { useBillingCommandBundle } from '../../hooks/useBillingData';
import { BillingField } from './BillingStudioHeader';

function getClient() {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) throw new Error('Supabase client unavailable');
  return client;
}

export function PaymentUpiSettingsSection({
  canManage,
  onToast,
}: {
  canManage: boolean;
  onToast: (t: { title: string; desc: string; tone: 'success' | 'error' }) => void;
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();
  const { data: bundle, isLoading } = useBillingCommandBundle();

  const [merchantUpiId, setMerchantUpiId] = React.useState('');
  const [merchantPayeeName, setMerchantPayeeName] = React.useState('');
  const [acceptUpi, setAcceptUpi] = React.useState(true);
  const [acceptCash, setAcceptCash] = React.useState(true);
  const [acceptCard, setAcceptCard] = React.useState(true);
  const [acceptOther, setAcceptOther] = React.useState(false);
  const [otherMethodLabel, setOtherMethodLabel] = React.useState('Other Authorized Method');
  const [defaultPaymentMethod, setDefaultPaymentMethod] = React.useState<PaymentMethod>('UPI');
  const [paymentInstructions, setPaymentInstructions] = React.useState('');
  const [confirmOwnershipAck, setConfirmOwnershipAck] = React.useState(false);

  React.useEffect(() => {
    const ps = bundle?.paymentSettings;
    if (!ps) return;
    setMerchantUpiId(ps.merchantUpiId);
    setMerchantPayeeName(ps.merchantPayeeName);
    setAcceptUpi(ps.acceptUpi);
    setAcceptCash(ps.acceptCash);
    setAcceptCard(ps.acceptCard);
    setAcceptOther(ps.acceptOther);
    setOtherMethodLabel(ps.otherMethodLabel ?? 'Other Authorized Method');
    setDefaultPaymentMethod(ps.defaultPaymentMethod);
    setPaymentInstructions(ps.paymentInstructions ?? '');
    setConfirmOwnershipAck(false);
  }, [bundle?.paymentSettings]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const parsed = paymentSettingsFormSchema.parse({
        merchantUpiId,
        merchantPayeeName,
        acceptUpi,
        acceptCash,
        acceptCard,
        acceptOther,
        otherMethodLabel,
        defaultPaymentMethod,
        paymentInstructions: paymentInstructions || null,
        confirmUpiOwnershipAck: confirmOwnershipAck,
      });
      await updateRestaurantPaymentSettingsSecureRpc(getClient(), activeRestaurantId!, parsed);
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: ['billing-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
        }),
        qc.invalidateQueries({
          queryKey: ['settings', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
        }),
      ]);
      setConfirmOwnershipAck(false);
      onToast({
        title: 'Payment & Direct UPI settings saved',
        desc: 'Destination UPI handle and method preferences are audited.',
        tone: 'success',
      });
    },
    onError: (err) => {
      onToast({
        title: 'Validation or permission error',
        desc: err instanceof Error ? err.message : 'Unable to update payment settings.',
        tone: 'error',
      });
    },
  });

  const sampleUpiUri = React.useMemo(() => {
    try {
      if (!acceptUpi || !merchantUpiId.trim()) return '';
      return buildUpiPaymentUriString({
        pa: merchantUpiId,
        pn: merchantPayeeName || 'RestroPilot Bistro',
        amPaise: 100,
        tr: 'RPTESTQR0001',
        tn: 'Sample Rs.1.00 QR check',
      });
    } catch {
      return '';
    }
  }, [acceptUpi, merchantUpiId, merchantPayeeName]);

  return (
    <SettingsSection
      title="Direct UPI QR & Accepted Payment Methods"
      description="Configure restaurant-owned merchant UPI VPA, manual verification policy, and accepted POS tender types. Requires RESTAURANT_ADMIN role."
      action={
        <StatusBadge
          label={bundle?.paymentSettings?.upiConfirmedAt ? 'UPI Ownership Confirmed' : 'Setup Needed'}
          tone={bundle?.paymentSettings?.upiConfirmedAt ? 'success' : 'warning'}
        />
      }
    >
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading payment configuration…</p>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <BillingField
                label="Merchant UPI ID (VPA)"
                disabled={!canManage}
                value={merchantUpiId}
                onChange={(e) => {
                  setMerchantUpiId(e.target.value);
                  setConfirmOwnershipAck(false);
                }}
                placeholder="restaurant@okaxis or merchant@sbi"
              />
              <BillingField
                label="Merchant Payee Display Name"
                disabled={!canManage}
                value={merchantPayeeName}
                onChange={(e) => setMerchantPayeeName(e.target.value)}
                placeholder="Emerald Spice Hospitality"
              />
            </div>

            <div className="space-y-2 rounded-xl border p-3.5">
              <PreferenceToggle
                label="Accept Direct UPI QR Payments"
                checked={acceptUpi}
                disabled={!canManage}
                onChange={setAcceptUpi}
              />
              <PreferenceToggle
                label="Accept Cash Payments"
                checked={acceptCash}
                disabled={!canManage}
                onChange={setAcceptCash}
              />
              <PreferenceToggle
                label="Accept External Card / EDC POS"
                checked={acceptCard}
                disabled={!canManage}
                onChange={setAcceptCard}
              />
              <PreferenceToggle
                label="Accept Other Authorized Payment Method"
                checked={acceptOther}
                disabled={!canManage}
                onChange={setAcceptOther}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <SelectControl
                label="Default POS Tender Method"
                disabled={!canManage}
                value={defaultPaymentMethod}
                onChange={(e) => setDefaultPaymentMethod(e.target.value as PaymentMethod)}
                options={PAYMENT_METHODS.map((m) => ({ value: m, label: m }))}
              />
              {acceptOther ? (
                <BillingField
                  label="Custom Method Label"
                  disabled={!canManage}
                  value={otherMethodLabel}
                  onChange={(e) => setOtherMethodLabel(e.target.value)}
                />
              ) : null}
            </div>

            <BillingField
              label="Cashier Verification Instructions (Shown next to QR)"
              disabled={!canManage}
              value={paymentInstructions}
              onChange={(e) => setPaymentInstructions(e.target.value)}
              placeholder="Verify SMS or merchant app credit before marking Paid."
            />

            {acceptUpi ? (
              <label className="flex items-start gap-2.5 rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-950 dark:bg-amber-950/30 dark:text-amber-200">
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={confirmOwnershipAck}
                  onChange={(e) => setConfirmOwnershipAck(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong>Explicit Ownership Confirmation Required:</strong> I verify that{' '}
                  <code className="font-mono">{merchantUpiId || 'this UPI ID'}</code> belongs to
                  this restaurant. RestroPilot checks UPI format syntax only and cannot verify bank
                  beneficiary ownership automatically.
                </span>
              </label>
            ) : null}

            <div className="flex justify-end">
              <Button
                disabled={!canManage || (acceptUpi && !confirmOwnershipAck) || saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
              >
                {saveMutation.isPending ? 'Saving…' : 'Save Payment Settings'}
              </Button>
            </div>
          </div>

          <div>
            {sampleUpiUri ? (
              <UpiQrPaymentCard
                payeeName={merchantPayeeName || 'RestroPilot Merchant'}
                upiId={merchantUpiId}
                amountPaise={100}
                transactionRef="RPTESTQR0001"
                upiUri={sampleUpiUri}
                invoiceNumber="SAMPLE ₹1.00 TEST"
                attemptStatus="INITIATED"
              />
            ) : (
              <div className="rounded-2xl border border-dashed p-6 text-center text-xs text-muted-foreground">
                Enter a valid Merchant UPI ID to preview a test ₹1.00 scannable UPI QR.
              </div>
            )}
          </div>
        </div>
      )}
    </SettingsSection>
  );
}

export function BillingPolicySettingsSection({
  canManage,
  onToast,
}: {
  canManage: boolean;
  onToast: (t: { title: string; desc: string; tone: 'success' | 'error' }) => void;
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();
  const { data: bundle, isLoading } = useBillingCommandBundle();

  const [maxPct, setMaxPct] = React.useState(DEFAULT_BILLING_SETTINGS.maxCashierDiscountPct);
  const [maxPaiseRupees, setMaxPaiseRupees] = React.useState(
    String(DEFAULT_BILLING_SETTINGS.maxCashierDiscountPaise / 100)
  );
  const [requireMgrAbove, setRequireMgrAbove] = React.useState(true);
  const [requireRegForCash, setRequireRegForCash] = React.useState(false);
  const [autoLockSession, setAutoLockSession] = React.useState(false);
  const [allowPartial, setAllowPartial] = React.useState(true);
  const [allowUnpaidOverride, setAllowUnpaidOverride] = React.useState(false);
  const [defaultPrintFormat, setDefaultPrintFormat] = React.useState<ReceiptPrintFormat>('80mm');
  const [enableCounterPos, setEnableCounterPos] = React.useState(true);
  const [enableTakeawayPos, setEnableTakeawayPos] = React.useState(true);
  const [ttlHours, setTtlHours] = React.useState(72);

  // Extended GST supplier state code + FY + rounding + HSN stored on restaurant/restaurant_settings
  const [supplierStateCode, setSupplierStateCode] = React.useState('');
  const [financialYearCode, setFinancialYearCode] = React.useState('2026-27');
  const [roundingMode, setRoundingMode] = React.useState<InvoiceRoundingMode>('NEAREST_RUPEE');
  const [defaultHsnSac, setDefaultHsnSac] = React.useState('996331');

  React.useEffect(() => {
    if (!bundle) return;
    const bs = bundle.billingSettings;
    if (bs) {
      setMaxPct(bs.maxCashierDiscountPct);
      setMaxPaiseRupees((bs.maxCashierDiscountPaise / 100).toFixed(2));
      setRequireMgrAbove(bs.requireManagerApprovalAboveLimit);
      setRequireRegForCash(bs.requireRegisterForCash);
      setAutoLockSession(bs.autoLockSessionOnFinalize);
      setAllowPartial(bs.allowPartialSessionInvoices);
      setAllowUnpaidOverride(bs.allowSessionCloseWithUnpaidOverride);
      setDefaultPrintFormat(bs.defaultPrintFormat);
      setEnableCounterPos(bs.enableCounterPos);
      setEnableTakeawayPos(bs.enableTakeawayPos);
      setTtlHours(bs.receiptLinkTtlHours);
    }
    setSupplierStateCode(bundle.taxConfig.supplierStateCode ?? '');
    setFinancialYearCode(bundle.taxConfig.financialYearCode);
    setRoundingMode(bundle.taxConfig.invoiceRoundingMode);
    setDefaultHsnSac(bundle.taxConfig.defaultHsnSac);
  }, [bundle]);

  const savePolicyMutation = useMutation({
    mutationFn: async () => {
      const client = getClient();
      const parsed = billingSettingsFormSchema.parse({
        maxCashierDiscountPct: maxPct,
        maxCashierDiscountPaise: Math.max(0, Math.round((Number(maxPaiseRupees || 0) || 0) * 100)),
        requireManagerApprovalAboveLimit: requireMgrAbove,
        requireRegisterForCash: requireRegForCash,
        autoLockSessionOnFinalize: autoLockSession,
        allowPartialSessionInvoices: allowPartial,
        allowSessionCloseWithUnpaidOverride: allowUnpaidOverride,
        defaultPrintFormat,
        enableCounterPos,
        enableTakeawayPos,
        receiptLinkTtlHours: ttlHours,
      });

      await updateBillingSettingsRpc(client, activeRestaurantId!, parsed);

      // Persist extended GST tax & FY parameters cleanly
      const selectedState = INDIAN_GST_STATE_CODES.find((s) => s.code === supplierStateCode);
      if (supplierStateCode) {
        await client
          .from('restaurants')
          .update({
            state_code: supplierStateCode,
            state_name: selectedState?.name ?? null,
          })
          .eq('id', activeRestaurantId!);
      }
      await client
        .from('restaurant_settings')
        .update({
          financial_year_code: financialYearCode.trim() || '2026-27',
          invoice_rounding_mode: roundingMode,
          default_hsn_sac: defaultHsnSac.trim() || '996331',
        })
        .eq('restaurant_id', activeRestaurantId!);

      await upsertReceiptTemplateRpc(client, activeRestaurantId!, {
        name: `Standard ${defaultPrintFormat}`,
        format: defaultPrintFormat,
        isDefault: true,
      });
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: ['billing-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
        }),
        qc.invalidateQueries({
          queryKey: ['settings', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
        }),
      ]);
      onToast({
        title: 'Billing & GST policy updated',
        desc: 'Discount limits, rounding, FY code, and POS channels synced.',
        tone: 'success',
      });
    },
    onError: (err) => {
      onToast({
        title: 'Update failed',
        desc: err instanceof Error ? err.message : 'Unable to save billing settings.',
        tone: 'error',
      });
    },
  });

  return (
    <SettingsSection
      title="POS Policy, GST Engine & Receipt Rules"
      description="Control cashier discount thresholds, cash register enforcement, invoice rounding, GST state code, and digital receipt expiry."
    >
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading billing policies…</p>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <BillingField
              label="Cashier Max Discount (%)"
              type="number"
              min="0"
              max="100"
              disabled={!canManage}
              value={maxPct}
              onChange={(e) => setMaxPct(Number(e.target.value) || 0)}
            />
            <BillingField
              label="Cashier Max Discount (₹)"
              type="number"
              min="0"
              step="0.01"
              disabled={!canManage}
              value={maxPaiseRupees}
              onChange={(e) => setMaxPaiseRupees(e.target.value)}
            />
            <BillingField
              label="Financial Year Series"
              disabled={!canManage}
              value={financialYearCode}
              onChange={(e) => setFinancialYearCode(e.target.value)}
              placeholder="2026-27"
            />
            <BillingField
              label="Default SAC / HSN Code"
              disabled={!canManage}
              value={defaultHsnSac}
              onChange={(e) => setDefaultHsnSac(e.target.value)}
              placeholder="996331"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SelectControl
              label="Supplier GST State Code"
              disabled={!canManage}
              value={supplierStateCode}
              onChange={(e) => setSupplierStateCode(e.target.value)}
              options={[
                { value: '', label: 'Select Restaurant State' },
                ...INDIAN_GST_STATE_CODES.map((s) => ({
                  value: s.code,
                  label: `${s.code} — ${s.name}`,
                })),
              ]}
            />
            <SelectControl
              label="Invoice Rounding Mode"
              disabled={!canManage}
              value={roundingMode}
              onChange={(e) => setRoundingMode(e.target.value as InvoiceRoundingMode)}
              options={INVOICE_ROUNDING_MODES.map((m) => ({
                value: m,
                label: m.replace(/_/g, ' '),
              }))}
            />
            <SelectControl
              label="Default Receipt Print Format"
              disabled={!canManage}
              value={defaultPrintFormat}
              onChange={(e) => setDefaultPrintFormat(e.target.value as ReceiptPrintFormat)}
              options={RECEIPT_PRINT_FORMATS.map((f) => ({ value: f, label: f }))}
            />
            <BillingField
              label="Receipt Share Link TTL (Hours)"
              type="number"
              min="1"
              max="720"
              disabled={!canManage}
              value={ttlHours}
              onChange={(e) => setTtlHours(Math.max(1, Number(e.target.value) || 72))}
            />
          </div>

          <div className="space-y-2 rounded-xl border p-3.5">
            <PreferenceToggle
              label="Require Manager Approval Above Cashier Discount Limit"
              checked={requireMgrAbove}
              disabled={!canManage}
              onChange={setRequireMgrAbove}
            />
            <PreferenceToggle
              label="Require Open Cash Drawer Shift for Cash Payments"
              checked={requireRegForCash}
              disabled={!canManage}
              onChange={setRequireRegForCash}
            />
            <PreferenceToggle
              label="Allow Partial / Item-wise Session Invoices"
              checked={allowPartial}
              disabled={!canManage}
              onChange={setAllowPartial}
            />
            <PreferenceToggle
              label="Auto-Lock Session Ordering When Invoice Finalizes"
              checked={autoLockSession}
              disabled={!canManage}
              onChange={setAutoLockSession}
            />
            <PreferenceToggle
              label="Allow Manager Override Closing Unpaid Dining Sessions"
              checked={allowUnpaidOverride}
              disabled={!canManage}
              onChange={setAllowUnpaidOverride}
            />
            <PreferenceToggle
              label="Enable Counter POS Mode"
              checked={enableCounterPos}
              disabled={!canManage}
              onChange={setEnableCounterPos}
            />
            <PreferenceToggle
              label="Enable Takeaway POS Mode"
              checked={enableTakeawayPos}
              disabled={!canManage}
              onChange={setEnableTakeawayPos}
            />
          </div>

          <div className="flex justify-end">
            <Button
              disabled={!canManage || savePolicyMutation.isPending}
              onClick={() => savePolicyMutation.mutate()}
            >
              {savePolicyMutation.isPending ? 'Saving…' : 'Save Billing & GST Policy'}
            </Button>
          </div>
        </div>
      )}
    </SettingsSection>
  );
}
