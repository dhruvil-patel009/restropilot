import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { getSupabaseEnv, resolveAdminInvitationRedirectUrl } from '@restropilot/config';
import type {
  PlatformDashboardMetrics,
  Restaurant,
  RestaurantInvitation,
  RestaurantStatus,
  SubscriptionHistoryEntry,
  SubscriptionPlan,
  SubscriptionStatus,
} from '@restropilot/types';
import type { RegisterRestaurantInput, SubscriptionPlanFormInput } from '@restropilot/validation';

function getClient() {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) {
    throw new Error('Supabase client is not configured');
  }
  return client;
}

async function invokeEdgeFunction<T>(
  functionName: string,
  method: 'GET' | 'POST',
  body?: Record<string, unknown>
): Promise<T> {
  const client = getClient();
  const env = getSupabaseEnv(import.meta.env);
  const { data: sessionData } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;

  if (!accessToken) {
    throw new Error('Authentication session required');
  }

  let res: Response;
  try {
    res = await fetch(`${env.url}/functions/v1/${functionName}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        apikey: env.publishableKey,
        Authorization: `Bearer ${accessToken}`,
        'x-request-id': crypto.randomUUID(),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (networkError) {
    const reason = networkError instanceof Error ? networkError.message : 'Network request failed';
    throw new Error(
      `Unable to reach Edge Function ${functionName} (${reason}). Verify CORS and network connectivity.`
    );
  }

  let parsed: (T & { error?: string; message?: string }) | null = null;
  try {
    const rawText = await res.text();
    parsed = rawText ? (JSON.parse(rawText) as T & { error?: string; message?: string }) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    throw new Error(
      parsed?.error ?? parsed?.message ?? `Edge Function ${functionName} failed (${res.status})`
    );
  }
  if (!parsed) {
    throw new Error(`Edge Function ${functionName} returned an empty response.`);
  }
  return parsed;
}

export interface DirectoryRestaurantRow {
  id: string;
  name: string;
  slug: string;
  businessType: string;
  city: string;
  status: RestaurantStatus;
  createdAt: string;
  planCode: string;
  subscriptionStatus: SubscriptionStatus | null;
  adminEmail: string | null;
  invitationId: string | null;
  invitationStatus: string | null;
  deliveryStatus: string | null;
}

export interface DirectoryQueryParams {
  page: number;
  pageSize: number;
  search: string;
  status: string;
  planCode: string;
  sortDir: 'asc' | 'desc';
}

export async function fetchPlatformDashboard() {
  const client = getClient();
  const [metricsRes, recentRestRes, recentAuditRes] = await Promise.all([
    client.rpc('get_platform_dashboard_metrics'),
    client
      .from('restaurants')
      .select('id, name, slug, status, business_type, city, created_at')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(5),
    client
      .from('audit_logs')
      .select('id, restaurant_id, actor_user_id, action, entity_type, entity_id, request_id, metadata, created_at')
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  if (metricsRes.error) {
    throw new Error(metricsRes.error.message);
  }

  return {
    metrics: metricsRes.data as unknown as PlatformDashboardMetrics,
    recentRestaurants: recentRestRes.data ?? [],
    recentAudits: recentAuditRes.data ?? [],
  };
}

export async function fetchRestaurantsDirectory(params: DirectoryQueryParams): Promise<{
  rows: DirectoryRestaurantRow[];
  totalCount: number;
}> {
  const client = getClient();
  const from = (params.page - 1) * params.pageSize;
  const to = from + params.pageSize - 1;

  let query = client
    .from('restaurants')
    .select(
      'id, name, slug, business_type, city, status, created_at, subscriptions(plan_code, status), restaurant_invitations(id, email, status, delivery_status)',
      { count: 'exact' }
    )
    .is('deleted_at', null)
    .order('created_at', { ascending: params.sortDir === 'asc' })
    .range(from, to);

  if (params.status && params.status !== 'ALL') {
    query = query.eq('status', params.status as RestaurantStatus);
  }
  if (params.search.trim()) {
    const term = params.search.trim();
    query = query.or(`name.ilike.%${term}%,slug.ilike.%${term}%,city.ilike.%${term}%`);
  }

  const { data, count, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const mapped: DirectoryRestaurantRow[] = (data ?? []).map((row) => {
    const subs = (row.subscriptions as unknown as Array<{ plan_code: string; status: SubscriptionStatus }>) ?? [];
    const invs =
      (row.restaurant_invitations as unknown as Array<{
        id: string;
        email: string;
        status: string;
        delivery_status: string;
      }>) ?? [];
    const latestSub = subs[0];
    const latestInv = invs[0];

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      businessType: row.business_type,
      city: row.city ?? '—',
      status: row.status,
      createdAt: row.created_at,
      planCode: latestSub?.plan_code ?? '—',
      subscriptionStatus: latestSub?.status ?? null,
      adminEmail: latestInv?.email ?? null,
      invitationId: latestInv?.id ?? null,
      invitationStatus: latestInv?.status ?? null,
      deliveryStatus: latestInv?.delivery_status ?? null,
    };
  });

  const filteredByPlan =
    params.planCode && params.planCode !== 'ALL'
      ? mapped.filter((r) => r.planCode === params.planCode)
      : mapped;

  return { rows: filteredByPlan, totalCount: count ?? filteredByPlan.length };
}

export async function fetchRestaurantDetails(restaurantId: string) {
  const client = getClient();
  const [restRes, subRes, histRes, invRes, auditRes] = await Promise.all([
    client.from('restaurants').select('*').eq('id', restaurantId).is('deleted_at', null).maybeSingle(),
    client.from('subscriptions').select('*').eq('restaurant_id', restaurantId).order('created_at', { ascending: false }).limit(1),
    client.from('subscription_history').select('*').eq('restaurant_id', restaurantId).order('created_at', { ascending: false }).limit(20),
    client.from('restaurant_invitations').select('*').eq('restaurant_id', restaurantId).order('created_at', { ascending: false }),
    client.from('audit_logs').select('*').eq('restaurant_id', restaurantId).order('created_at', { ascending: false }).limit(30),
  ]);

  if (restRes.error) throw new Error(restRes.error.message);
  if (!restRes.data) throw new Error('Restaurant not found');

  const r = restRes.data;
  const restaurant: Restaurant = {
    id: r.id,
    name: r.name,
    slug: r.slug,
    currency: r.currency,
    timezone: r.timezone,
    isActive: r.is_active,
    status: r.status,
    businessType: r.business_type,
    contactName: r.contact_name ?? undefined,
    contactEmail: r.contact_email ?? undefined,
    contactPhone: r.contact_phone ?? undefined,
    addressLine: r.address_line ?? undefined,
    city: r.city ?? undefined,
    state: r.state ?? undefined,
    postalCode: r.postal_code ?? undefined,
    country: r.country,
    gstin: r.gstin ?? undefined,
    statusReason: r.status_reason ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };

  return {
    restaurant,
    subscription: subRes.data?.[0] ?? null,
    subscriptionHistory: (histRes.data ?? []).map((h) => ({
      id: h.id,
      subscriptionId: h.subscription_id,
      restaurantId: h.restaurant_id,
      previousPlanCode: h.previous_plan_code,
      newPlanCode: h.new_plan_code,
      previousStatus: h.previous_status,
      newStatus: h.new_status,
      effectiveAt: h.effective_at,
      reason: h.reason ?? undefined,
      createdAt: h.created_at,
    })) as SubscriptionHistoryEntry[],
    invitations: (invRes.data ?? []).map((inv) => ({
      id: inv.id,
      restaurantId: inv.restaurant_id,
      email: inv.email,
      recipientName: inv.recipient_name,
      intendedRole: inv.intended_role,
      status: inv.status,
      deliveryStatus: inv.delivery_status,
      expiresAt: inv.expires_at,
      acceptedAt: inv.accepted_at ?? undefined,
      deliveryAttemptCount: inv.delivery_attempt_count,
      lastDeliveryAttemptAt: inv.last_delivery_attempt_at ?? undefined,
      deliveryError: inv.delivery_error ?? undefined,
      createdAt: inv.created_at,
    })) as RestaurantInvitation[],
    auditLogs: auditRes.data ?? [],
  };
}

export async function fetchSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  const client = getClient();
  const { data, error } = await client
    .from('subscription_plans')
    .select('*')
    .order('price_paise', { ascending: true });
  if (error) throw new Error(error.message);

  return (data ?? []).map((p) => ({
    id: p.id,
    planCode: p.plan_code,
    name: p.name,
    description: p.description ?? undefined,
    pricePaise: p.price_paise,
    currency: p.currency,
    billingInterval: p.billing_interval,
    maxTables: p.max_tables,
    maxStaff: p.max_staff,
    features: Array.isArray(p.features) ? p.features.map(String) : [],
    isActive: p.is_active,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  }));
}

export async function fetchSubscriptionsDirectory() {
  const client = getClient();
  const { data, error } = await client
    .from('subscriptions')
    .select('*, restaurants(name, slug, status)')
    .order('current_period_end', { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchInvitationsDirectory() {
  const client = getClient();
  const { data, error } = await client
    .from('restaurant_invitations')
    .select('*, restaurants(name, slug)')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchPlatformAuditLogs() {
  const client = getClient();
  const { data, error } = await client
    .from('audit_logs')
    .select('*, restaurants(name)')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return data ?? [];
}

function getInvitationRedirectUrl(): string | undefined {
  const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
  return resolveAdminInvitationRedirectUrl(import.meta.env, origin);
}

export async function registerRestaurant(input: RegisterRestaurantInput) {
  const invitationRedirectUrl = getInvitationRedirectUrl();
  return invokeEdgeFunction<{
    restaurantId: string;
    subscriptionId: string;
    invitationId: string;
    deliveryStatus: string;
    deliveryError: string | null;
  }>('register-restaurant', 'POST', {
    ...input,
    ...(invitationRedirectUrl ? { invitationRedirectUrl } : {}),
  });
}

export async function resendInvitation(invitationId: string) {
  const invitationRedirectUrl = getInvitationRedirectUrl();
  return invokeEdgeFunction<{
    invitationId: string;
    deliveryStatus: string;
    deliveryError: string | null;
  }>('resend-invitation', 'POST', {
    invitationId,
    ...(invitationRedirectUrl ? { invitationRedirectUrl } : {}),
  });
}

export async function manageRestaurantStatus(
  restaurantId: string,
  status: RestaurantStatus,
  reason?: string
) {
  return invokeEdgeFunction('manage-restaurant-status', 'POST', {
    restaurantId,
    status,
    reason,
  });
}

export async function manageSubscription(payload: {
  subscriptionId: string;
  planCode?: string;
  nextStatus?: SubscriptionStatus;
  extendTrialDays?: number;
  reason?: string;
}) {
  return invokeEdgeFunction('manage-subscription', 'POST', payload);
}

export async function updateRestaurantDetails(
  restaurantId: string,
  payload: {
    name: string;
    businessType: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    addressLine: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    timezone: string;
    currency: string;
    gstin?: string;
  }
) {
  const client = getClient();
  const { data, error } = await client.rpc('update_restaurant_details_atomic', {
    p_restaurant_id: restaurantId,
    p_name: payload.name,
    p_business_type: payload.businessType,
    p_contact_name: payload.contactName,
    p_contact_email: payload.contactEmail,
    p_contact_phone: payload.contactPhone,
    p_address_line: payload.addressLine,
    p_city: payload.city,
    p_state: payload.state,
    p_postal_code: payload.postalCode,
    p_country: payload.country,
    p_timezone: payload.timezone,
    p_currency: payload.currency,
    p_gstin: payload.gstin ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertSubscriptionPlan(input: SubscriptionPlanFormInput) {
  const client = getClient();
  const features = input.featuresText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const { data, error } = await client.rpc('upsert_subscription_plan_atomic', {
    p_plan_code: input.planCode,
    p_name: input.name,
    p_description: (input.description ?? null) as unknown as string,
    p_price_paise: input.pricePaise,
    p_currency: input.currency,
    p_billing_interval: input.billingInterval,
    p_max_tables: (input.maxTables ?? null) as unknown as number,
    p_max_staff: (input.maxStaff ?? null) as unknown as number,
    p_features: features,
    p_is_active: input.isActive,
  });
  if (error) throw new Error(error.message);
  return data;
}

export interface SuperAdminPlatformAnalytics {
  totalRestaurants: number;
  activeRestaurants: number;
  pendingRestaurants: number;
  suspendedRestaurants: number;
  activeSubscriptions: number;
  trialSubscriptions: number;
  expiring7d: number;
  expiring30d: number;
  estimatedMrrPaise: number;
  planDistribution: Array<{ planCode: string; count: number }>;
  onboardingTrend: Array<{ month: string; count: number }>;
}

export async function fetchSuperAdminPlatformAnalytics(): Promise<SuperAdminPlatformAnalytics> {
  const client = getClient();
  const { data, error } = await client.rpc('get_super_admin_platform_analytics');
  if (error) {
    throw new Error(error.message);
  }
  return data as unknown as SuperAdminPlatformAnalytics;
}
