import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type BillingCommandBundle,
  closeCashRegisterSessionRpc,
  closeSettledDiningSessionRpc,
  configureInvoiceSplitsRpc,
  confirmInvoicePaymentRpc,
  createRestroPilotSupabaseClient,
  dispatchReceiptPrint,
  fetchBillingCommandBundle,
  initiateUpiPaymentAttemptRpc,
  openCashRegisterSessionRpc,
  prepareOrFinalizeSessionInvoiceRpc,
  recordCashRegisterMovementRpc,
  recordInvoiceReprintRpc,
  recordRefundAndCreditNoteRpc,
  regenerateInvoiceReceiptLinkRpc,
  submitPosOrderRpc,
  upsertCustomerRecordRpc,
  voidInvoiceRpc,
} from '@restropilot/api-client';
import { useAuth, useTenant } from '@restropilot/auth';
import { getSupabaseEnv } from '@restropilot/config';
import type {
  BillingMode,
  CashMovementKind,
  ReceiptPrintFormat,
  SplitMode,
  TableStatus,
} from '@restropilot/types';

function getClient() {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) {
    throw new Error('Supabase client is not configured');
  }
  return client;
}

export type BillingRealtimeState = 'CONNECTED' | 'RECONNECTING' | 'POLLING';

const BILLING_REALTIME_TABLES = [
  'invoices',
  'invoice_items',
  'invoice_splits',
  'payments',
  'payment_attempts',
  'cash_registers',
  'cash_register_sessions',
  'cash_movements',
  'refunds',
  'credit_notes',
  'orders',
  'table_sessions',
  'service_requests',
] as const;

export function useBillingRealtime(restaurantId: string | null | undefined) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [state, setState] = React.useState<BillingRealtimeState>('RECONNECTING');

  React.useEffect(() => {
    if (!restaurantId) return;
    const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
    if (!client) return;
    let active = true;
    let invalidateTimer: number | null = null;

    const triggerRefresh = () => {
      if (invalidateTimer !== null) window.clearTimeout(invalidateTimer);
      invalidateTimer = window.setTimeout(() => {
        void qc.invalidateQueries({
          queryKey: ['billing-studio', user?.id ?? 'anon', restaurantId],
        });
      }, 250);
    };

    const channel = client.channel(`billing-studio-${restaurantId}`);
    for (const table of BILLING_REALTIME_TABLES) {
      channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        triggerRefresh
      );
    }

    channel.subscribe((status) => {
      if (!active) return;
      if (status === 'SUBSCRIBED') setState('CONNECTED');
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        setState('POLLING');
      } else {
        setState('RECONNECTING');
      }
    });

    return () => {
      active = false;
      if (invalidateTimer !== null) window.clearTimeout(invalidateTimer);
      void client.removeChannel(channel);
    };
  }, [qc, restaurantId, user?.id]);

  return state;
}

export function useBillingCommandBundle() {
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();
  const realtimeState = useBillingRealtime(activeRestaurantId);

  const query = useQuery<BillingCommandBundle>({
    queryKey: ['billing-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
    queryFn: () => fetchBillingCommandBundle(getClient(), activeRestaurantId!),
    enabled: Boolean(user?.id && activeRestaurantId),
    refetchInterval: realtimeState === 'POLLING' ? 20_000 : 45_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  return { ...query, realtimeState };
}

export function useBillingMutations() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();

  const invalidateAll = async () => {
    const rid = activeRestaurantId ?? 'none';
    const uid = user?.id ?? 'anon';
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['billing-studio', uid, rid] }),
      qc.invalidateQueries({ queryKey: ['order-studio', uid, rid] }),
      qc.invalidateQueries({ queryKey: ['kitchen-studio', uid, rid] }),
      qc.invalidateQueries({ queryKey: ['table-studio', uid, rid] }),
      qc.invalidateQueries({ queryKey: ['settings', uid, rid] }),
    ]);
  };

  return {
    submitPosOrder: useMutation({
      mutationFn: (input: {
        billingMode: BillingMode;
        tableId?: string | null;
        sessionId?: string | null;
        guestCount?: number;
        items: Array<{
          menuItemId: string;
          variantId?: string | null;
          addonIds?: string[];
          quantity: number;
          specialInstructions?: string | null;
        }>;
        customerInstructions?: string | null;
        staffNotes?: string | null;
        idempotencyKey?: string | null;
      }) => submitPosOrderRpc(getClient(), activeRestaurantId!, input),
      onSuccess: invalidateAll,
    }),

    prepareOrFinalizeInvoice: useMutation({
      mutationFn: (payload: Record<string, unknown>) =>
        prepareOrFinalizeSessionInvoiceRpc(getClient(), activeRestaurantId!, payload),
      onSuccess: invalidateAll,
    }),

    voidInvoice: useMutation({
      mutationFn: (args: { invoiceId: string; reason: string }) =>
        voidInvoiceRpc(getClient(), activeRestaurantId!, args.invoiceId, args.reason),
      onSuccess: invalidateAll,
    }),

    configureInvoiceSplits: useMutation({
      mutationFn: (args: {
        invoiceId: string;
        splitMode: SplitMode;
        splits: Array<Record<string, unknown>>;
      }) =>
        configureInvoiceSplitsRpc(
          getClient(),
          activeRestaurantId!,
          args.invoiceId,
          args.splitMode,
          args.splits
        ),
      onSuccess: invalidateAll,
    }),

    initiateUpiAttempt: useMutation({
      mutationFn: (args: { invoiceId: string; splitId?: string | null; notes?: string | null }) =>
        initiateUpiPaymentAttemptRpc(
          getClient(),
          activeRestaurantId!,
          args.invoiceId,
          args.splitId,
          args.notes
        ),
      onSuccess: invalidateAll,
    }),

    confirmPayment: useMutation({
      mutationFn: (payload: Record<string, unknown>) =>
        confirmInvoicePaymentRpc(getClient(), activeRestaurantId!, payload),
      onSuccess: invalidateAll,
    }),

    openRegisterSession: useMutation({
      mutationFn: (args: {
        registerId: string;
        openingFloatPaise: number;
        notes?: string | null;
      }) =>
        openCashRegisterSessionRpc(
          getClient(),
          activeRestaurantId!,
          args.registerId,
          args.openingFloatPaise,
          args.notes
        ),
      onSuccess: invalidateAll,
    }),

    recordCashMovement: useMutation({
      mutationFn: (args: {
        registerSessionId: string;
        movementKind: CashMovementKind;
        amountPaise: number;
        reason: string;
      }) =>
        recordCashRegisterMovementRpc(
          getClient(),
          activeRestaurantId!,
          args.registerSessionId,
          args.movementKind,
          args.amountPaise,
          args.reason
        ),
      onSuccess: invalidateAll,
    }),

    closeRegisterSession: useMutation({
      mutationFn: (args: {
        registerSessionId: string;
        countedClosingPaise: number;
        closingNotes?: string | null;
        markManagerReviewed?: boolean;
      }) =>
        closeCashRegisterSessionRpc(
          getClient(),
          activeRestaurantId!,
          args.registerSessionId,
          args.countedClosingPaise,
          args.closingNotes,
          args.markManagerReviewed
        ),
      onSuccess: invalidateAll,
    }),

    recordRefund: useMutation({
      mutationFn: (payload: Record<string, unknown>) =>
        recordRefundAndCreditNoteRpc(getClient(), activeRestaurantId!, payload),
      onSuccess: invalidateAll,
    }),

    recordReprint: useMutation({
      mutationFn: (args: { invoiceId: string; format: ReceiptPrintFormat }) =>
        recordInvoiceReprintRpc(getClient(), activeRestaurantId!, args.invoiceId, args.format),
      onSuccess: invalidateAll,
    }),

    regenerateReceiptLink: useMutation({
      mutationFn: (invoiceId: string) =>
        regenerateInvoiceReceiptLinkRpc(getClient(), activeRestaurantId!, invoiceId),
      onSuccess: invalidateAll,
    }),

    closeSettledSession: useMutation({
      mutationFn: (args: {
        sessionId: string;
        releaseTableStatus?: TableStatus;
        overrideUnpaid?: boolean;
        overrideReason?: string | null;
      }) =>
        closeSettledDiningSessionRpc(getClient(), activeRestaurantId!, args.sessionId, {
          releaseTableStatus: args.releaseTableStatus,
          overrideUnpaid: args.overrideUnpaid,
          overrideReason: args.overrideReason,
        }),
      onSuccess: invalidateAll,
    }),

    upsertCustomer: useMutation({
      mutationFn: (payload: Record<string, unknown>) =>
        upsertCustomerRecordRpc(getClient(), activeRestaurantId!, payload),
      onSuccess: invalidateAll,
    }),

    printReceipt: useMutation({
      mutationFn: (args: {
        invoiceId: string;
        restaurantName: string;
        invoiceNumber: string;
        format: ReceiptPrintFormat;
        totalPaise: number;
        settlementStatus: InvoiceRecordSettlementStatus;
      }) => dispatchReceiptPrint(getClient(), activeRestaurantId!, args),
      onSuccess: invalidateAll,
    }),
  };
}

type InvoiceRecordSettlementStatus = BillingCommandBundle['invoices'][number]['settlementStatus'];
