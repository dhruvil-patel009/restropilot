import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type {
  CartOrderPreparationPayload,
  CustomerOrderingStateResponse,
  CustomerSessionOrdersBundle,
  CustomerTrackedOrder,
  ServiceRequestType,
} from '@restropilot/types';

export interface StoredDiningCredential {
  sessionToken: string;
  trackingChannelKey: string;
  sessionCode: string | null;
  expiresAt: string;
}

export class CustomerOrderApiError extends Error {
  readonly code: string;
  readonly httpStatus: number;

  constructor(code: string, message: string, httpStatus = 400) {
    super(message);
    this.name = 'CustomerOrderApiError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

const SESSION_CRED_PREFIX = 'restropilot_session_cred_v1:';

function getCredStorageKey(restaurantKey: string, tableKey: string): string {
  return `${SESSION_CRED_PREFIX}${restaurantKey}:${tableKey}`;
}

export function readStoredDiningCredential(
  restaurantKey: string,
  tableKey: string
): StoredDiningCredential | null {
  if (typeof window === 'undefined' || !restaurantKey || !tableKey) return null;
  try {
    const raw = window.localStorage.getItem(getCredStorageKey(restaurantKey, tableKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDiningCredential>;
    if (!parsed.sessionToken || !parsed.expiresAt) return null;
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
      window.localStorage.removeItem(getCredStorageKey(restaurantKey, tableKey));
      return null;
    }
    return {
      sessionToken: parsed.sessionToken,
      trackingChannelKey: parsed.trackingChannelKey ?? '',
      sessionCode: parsed.sessionCode ?? null,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

export function writeStoredDiningCredential(
  restaurantKey: string,
  tableKey: string,
  cred: StoredDiningCredential
): void {
  if (typeof window === 'undefined' || !restaurantKey || !tableKey) return;
  try {
    window.localStorage.setItem(getCredStorageKey(restaurantKey, tableKey), JSON.stringify(cred));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearStoredDiningCredential(restaurantKey: string, tableKey: string): void {
  if (typeof window === 'undefined' || !restaurantKey || !tableKey) return;
  try {
    window.localStorage.removeItem(getCredStorageKey(restaurantKey, tableKey));
  } catch {
    // Ignore
  }
}

async function callCustomerOrderingEndpoint<T>(
  body: Record<string, unknown>,
  envRecord: Record<string, string | undefined> = import.meta.env
): Promise<T> {
  const supabaseEnv = getSupabaseEnv(envRecord);
  if (!supabaseEnv.isConfigured) {
    throw new CustomerOrderApiError(
      'ORDERING_DISABLED',
      'Live ordering requires configured Supabase credentials.',
      503
    );
  }

  const endpoint = `${supabaseEnv.url.replace(/\/+$/, '')}/functions/v1/customer-ordering`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseEnv.publishableKey,
    },
    body: JSON.stringify(body),
  });

  const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const code = typeof json.code === 'string' ? json.code : 'REQUEST_FAILED';
    const message =
      typeof json.error === 'string'
        ? json.error
        : typeof json.message === 'string'
          ? json.message
          : 'Unable to complete request.';
    throw new CustomerOrderApiError(code, message, response.status);
  }

  return json as T;
}

export async function getOrderingState(
  qrToken: string,
  sessionToken?: string | null
): Promise<CustomerOrderingStateResponse> {
  return callCustomerOrderingEndpoint<CustomerOrderingStateResponse>({
    action: 'state',
    qrToken,
    sessionToken: sessionToken ?? '',
  });
}

export async function establishDiningSession(
  qrToken: string,
  input?: { pin?: string; existingSessionToken?: string | null; deviceLabel?: string }
): Promise<CustomerOrderingStateResponse> {
  return callCustomerOrderingEndpoint<CustomerOrderingStateResponse>({
    action: 'session',
    qrToken,
    pin: input?.pin ?? '',
    sessionToken: input?.existingSessionToken ?? '',
    deviceLabel: input?.deviceLabel ?? 'Mobile Browser',
  });
}

export async function submitCustomerOrder(
  payload: CartOrderPreparationPayload & {
    sessionToken: string;
    customerInstructions: string;
    idempotencyKey: string;
    acceptPriceChange?: boolean;
  }
): Promise<{
  idempotentReplay: boolean;
  order: {
    id: string;
    order_number: string;
    status: string;
    subtotal_paise: number;
    estimated_tax_paise: number;
    total_paise: number;
    estimated_prep_minutes: number | null;
    created_at: string;
  };
}> {
  return callCustomerOrderingEndpoint({
    action: 'submit-order',
    qrToken: payload.qrToken,
    sessionToken: payload.sessionToken,
    items: payload.items,
    customerInstructions: payload.customerInstructions,
    idempotencyKey: payload.idempotencyKey,
    acceptPriceChange: payload.acceptPriceChange === true,
  });
}

export async function fetchTrackedOrders(
  qrToken: string,
  sessionToken: string
): Promise<CustomerSessionOrdersBundle> {
  return callCustomerOrderingEndpoint<CustomerSessionOrdersBundle>({
    action: 'track',
    qrToken,
    sessionToken,
  });
}

export async function cancelCustomerOrder(
  qrToken: string,
  sessionToken: string,
  orderId: string,
  reason?: string
): Promise<{ cancelled: boolean; orderId: string; orderNumber: string }> {
  return callCustomerOrderingEndpoint({
    action: 'cancel-order',
    qrToken,
    sessionToken,
    orderId,
    reason: reason ?? 'Cancelled by customer',
  });
}

export async function sendCustomerServiceRequest(
  qrToken: string,
  sessionToken: string,
  requestType: ServiceRequestType,
  notes?: string
): Promise<{
  duplicate: boolean;
  request: {
    id: string;
    request_type: ServiceRequestType;
    status: string;
    created_at: string;
  };
}> {
  return callCustomerOrderingEndpoint({
    action: 'service-request',
    qrToken,
    sessionToken,
    requestType,
    notes: notes ?? '',
  });
}

export const customerOrderingTransport = {
  getOrderingState,
  establishDiningSession,
  submitCustomerOrder,
  fetchTrackedOrders,
  cancelCustomerOrder,
  sendCustomerServiceRequest,
};

export function useCustomerOrderingSession(
  qrToken: string,
  restaurantKey: string,
  tableKey: string,
  enabled: boolean
) {
  const qc = useQueryClient();
  const supabaseEnv = getSupabaseEnv(import.meta.env);

  const [storedCred, setStoredCred] = React.useState<StoredDiningCredential | null>(() =>
    readStoredDiningCredential(restaurantKey, tableKey)
  );

  React.useEffect(() => {
    setStoredCred(readStoredDiningCredential(restaurantKey, tableKey));
  }, [restaurantKey, tableKey]);

  const queryKey = React.useMemo(
    () => ['customer-ordering-state', qrToken, restaurantKey, tableKey, storedCred?.sessionToken ?? 'none'],
    [qrToken, restaurantKey, tableKey, storedCred?.sessionToken]
  );

  const stateQuery = useQuery({
    queryKey,
    queryFn: async () => {
      try {
        const res = await customerOrderingTransport.getOrderingState(
          qrToken,
          storedCred?.sessionToken ?? null
        );
        if (storedCred && res.status !== 'AUTHORIZED') {
          clearStoredDiningCredential(restaurantKey, tableKey);
          setStoredCred(null);
        }
        return res;
      } catch (err) {
        if (
          err instanceof CustomerOrderApiError &&
          err.code === 'ORDERING_DISABLED'
        ) {
          return {
            status: 'ORDERING_DISABLED',
            message: err.message,
          } satisfies CustomerOrderingStateResponse;
        }
        throw err;
      }
    },
    enabled: Boolean(enabled && qrToken && restaurantKey && tableKey),
    refetchInterval: (q) => {
      const orders: CustomerTrackedOrder[] = q.state.data?.sessionData?.orders ?? [];
      const hasOpenOrder = orders.some(
        (o) => o.status !== 'SERVED' && o.status !== 'REJECTED' && o.status !== 'CANCELLED'
      );
      return hasOpenOrder ? 15_000 : 45_000;
    },
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  const trackingChannelKey =
    stateQuery.data?.trackingChannelKey ?? storedCred?.trackingChannelKey ?? '';

  // Subscribe only to this customer's opaque tracking channel signal
  React.useEffect(() => {
    if (!trackingChannelKey || !supabaseEnv.isConfigured) return;
    const client = createRestroPilotSupabaseClient(supabaseEnv);
    if (!client) return;

    const channel = client
      .channel(`customer-track-${trackingChannelKey}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'public_order_tracking_signals',
          filter: `channel_key=eq.${trackingChannelKey}`,
        },
        () => {
          void qc.invalidateQueries({ queryKey });
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [trackingChannelKey, supabaseEnv, qc, queryKey]);

  const activateSession = React.useCallback(
    async (pin?: string): Promise<CustomerOrderingStateResponse> => {
      const res = await customerOrderingTransport.establishDiningSession(qrToken, {
        pin,
        existingSessionToken: storedCred?.sessionToken ?? null,
      });
      if (res.status === 'AUTHORIZED' && res.sessionToken && res.expiresAt) {
        const nextCred: StoredDiningCredential = {
          sessionToken: res.sessionToken,
          trackingChannelKey: res.trackingChannelKey ?? '',
          sessionCode: res.sessionCode ?? null,
          expiresAt: res.expiresAt,
        };
        writeStoredDiningCredential(restaurantKey, tableKey, nextCred);
        setStoredCred(nextCred);
      }
      await qc.invalidateQueries({ queryKey: ['customer-ordering-state', qrToken, restaurantKey, tableKey] });
      return res;
    },
    [qrToken, restaurantKey, tableKey, storedCred?.sessionToken, qc]
  );

  const invalidateTracking = React.useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ['customer-ordering-state', qrToken, restaurantKey, tableKey] });
  }, [qc, qrToken, restaurantKey, tableKey]);

  return {
    stateQuery,
    orderingState: stateQuery.data,
    storedCred,
    activateSession,
    invalidateTracking,
    clearCredential: () => {
      clearStoredDiningCredential(restaurantKey, tableKey);
      setStoredCred(null);
    },
  };
}
