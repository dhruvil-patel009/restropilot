import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, sha256Hex } from '../_shared/supabase.ts';

function getClientIp(req: Request): string {
  const cf = req.headers.get('cf-connecting-ip');
  if (cf && cf.trim()) return cf.trim();
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded && forwarded.trim()) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return 'unknown';
}

function classifyError(message: string): { status: number; code: string; cleanMessage: string } {
  if (message.startsWith('RATE_LIMITED:')) {
    return { status: 429, code: 'RATE_LIMITED', cleanMessage: message.replace(/^RATE_LIMITED:\s*/, '') };
  }
  if (message.startsWith('PRICE_CHANGED:')) {
    return { status: 409, code: 'PRICE_CHANGED', cleanMessage: message.replace(/^PRICE_CHANGED:\s*/, '') };
  }
  if (message.startsWith('IDEMPOTENCY_CONFLICT:')) {
    return { status: 409, code: 'IDEMPOTENCY_CONFLICT', cleanMessage: message.replace(/^IDEMPOTENCY_CONFLICT:\s*/, '') };
  }
  if (message.startsWith('ITEM_UNAVAILABLE:')) {
    return { status: 409, code: 'ITEM_UNAVAILABLE', cleanMessage: message.replace(/^ITEM_UNAVAILABLE:\s*/, '') };
  }
  if (message.startsWith('SESSION_EXPIRED:') || message.startsWith('SESSION_INVALID:')) {
    return { status: 401, code: 'SESSION_EXPIRED', cleanMessage: message.replace(/^SESSION_(EXPIRED|INVALID):\s*/, '') };
  }
  if (message.startsWith('ORDERING_DISABLED:')) {
    return { status: 403, code: 'ORDERING_DISABLED', cleanMessage: message.replace(/^ORDERING_DISABLED:\s*/, '') };
  }
  if (message.startsWith('INVALID_QR:')) {
    return { status: 403, code: 'INVALID_QR', cleanMessage: message.replace(/^INVALID_QR:\s*/, '') };
  }
  return { status: 400, code: 'VALIDATION_ERROR', cleanMessage: message };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: getCorsHeaders(req) });
  }

  if (req.method !== 'POST') {
    return jsonResponse(req, 405, { error: 'Method not allowed. Use POST with action.' });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse(req, 400, { code: 'INVALID_JSON', error: 'Invalid JSON request payload' });
  }

  const action = typeof body.action === 'string' ? body.action.trim() : '';
  const qrToken = typeof body.qrToken === 'string' ? body.qrToken.trim() : '';
  const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken.trim() : '';

  if (!qrToken || qrToken.length < 16 || !/^[A-Za-z0-9_-]+$/.test(qrToken)) {
    return jsonResponse(req, 400, {
      code: 'INVALID_QR',
      error: 'Valid table QR token is required.',
    });
  }

  const serviceClient = createServiceClient();
  const ipHash = await sha256Hex(`${getClientIp(req)}::day10_customer_ordering_v1`);

  if (action === 'state') {
    const { data, error } = await serviceClient.rpc('get_public_ordering_state', {
      p_qr_token: qrToken,
      p_cred_token: sessionToken || null,
      p_client_ip_hash: ipHash,
    });
    if (error) {
      const mapped = classifyError(error.message);
      return jsonResponse(req, mapped.status, { code: mapped.code, error: mapped.cleanMessage });
    }
    return jsonResponse(req, 200, (data ?? {}) as Record<string, unknown>);
  }

  if (action === 'session') {
    const pin = typeof body.pin === 'string' ? body.pin.trim() : null;
    const deviceLabel = typeof body.deviceLabel === 'string' ? body.deviceLabel.trim() : null;
    const { data, error } = await serviceClient.rpc('establish_customer_dining_session', {
      p_qr_token: qrToken,
      p_pin: pin,
      p_existing_cred_token: sessionToken || null,
      p_device_label: deviceLabel,
      p_client_ip_hash: ipHash,
    });
    if (error) {
      const mapped = classifyError(error.message);
      return jsonResponse(req, mapped.status, { code: mapped.code, error: mapped.cleanMessage });
    }
    const payload = (data ?? {}) as Record<string, unknown>;
    const status = payload.status === 'RATE_LIMITED' ? 429 : 200;
    return jsonResponse(req, status, payload);
  }

  if (!sessionToken || sessionToken.length < 16) {
    return jsonResponse(req, 401, {
      code: 'SESSION_REQUIRED',
      error: 'Authorized dining session credential is required.',
    });
  }

  if (action === 'submit-order') {
    const items = Array.isArray(body.items) ? body.items : [];
    const customerInstructions =
      typeof body.customerInstructions === 'string' ? body.customerInstructions : null;
    const idempotencyKey =
      typeof body.idempotencyKey === 'string' ? body.idempotencyKey : null;
    const acceptPriceChange = body.acceptPriceChange === true;

    const { data, error } = await serviceClient.rpc('submit_customer_qr_order', {
      p_qr_token: qrToken,
      p_cred_token: sessionToken,
      p_items: items,
      p_customer_instructions: customerInstructions,
      p_idempotency_key: idempotencyKey,
      p_accept_price_change: acceptPriceChange,
      p_client_ip_hash: ipHash,
    });

    if (error) {
      const mapped = classifyError(error.message);
      return jsonResponse(req, mapped.status, { code: mapped.code, error: mapped.cleanMessage });
    }
    return jsonResponse(req, 200, (data ?? {}) as Record<string, unknown>);
  }

  if (action === 'track') {
    const { data, error } = await serviceClient.rpc('get_customer_session_orders', {
      p_qr_token: qrToken,
      p_cred_token: sessionToken,
      p_client_ip_hash: ipHash,
    });
    if (error) {
      const mapped = classifyError(error.message);
      return jsonResponse(req, mapped.status, { code: mapped.code, error: mapped.cleanMessage });
    }
    return jsonResponse(req, 200, (data ?? {}) as Record<string, unknown>);
  }

  if (action === 'cancel-order') {
    const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
    const reason = typeof body.reason === 'string' ? body.reason : null;
    if (!orderId) {
      return jsonResponse(req, 400, { code: 'VALIDATION_ERROR', error: 'Order ID is required' });
    }
    const { data, error } = await serviceClient.rpc('cancel_customer_qr_order', {
      p_qr_token: qrToken,
      p_cred_token: sessionToken,
      p_order_id: orderId,
      p_reason: reason,
      p_client_ip_hash: ipHash,
    });
    if (error) {
      const mapped = classifyError(error.message);
      return jsonResponse(req, mapped.status, { code: mapped.code, error: mapped.cleanMessage });
    }
    return jsonResponse(req, 200, (data ?? {}) as Record<string, unknown>);
  }

  if (action === 'service-request') {
    const requestType = typeof body.requestType === 'string' ? body.requestType : '';
    const notes = typeof body.notes === 'string' ? body.notes : null;
    const { data, error } = await serviceClient.rpc('create_customer_service_request', {
      p_qr_token: qrToken,
      p_cred_token: sessionToken,
      p_request_type: requestType,
      p_notes: notes,
      p_client_ip_hash: ipHash,
    });
    if (error) {
      const mapped = classifyError(error.message);
      return jsonResponse(req, mapped.status, { code: mapped.code, error: mapped.cleanMessage });
    }
    return jsonResponse(req, 200, (data ?? {}) as Record<string, unknown>);
  }

  if (action === 'bill-preview') {
    const credToken = typeof body.credToken === 'string' ? body.credToken.trim() : '';
    if (!credToken) {
      return jsonResponse(req, 401, {
        code: 'SESSION_AUTH_REQUIRED',
        error: 'Session credential is required to inspect table bill preview.',
      });
    }
    const { data, error } = await serviceClient.rpc('get_customer_session_bill_preview', {
      p_qr_token: qrToken,
      p_cred_token: credToken,
      p_client_ip_hash: ipHash,
    });
    if (error) {
      return mapRpcError(req, error.message);
    }
    return jsonResponse(req, 200, { ok: true, billPreview: data ?? null });
  }

  return jsonResponse(req, 400, {
    code: 'UNKNOWN_ACTION',
    error: 'Unsupported customer-ordering action.',
  });
});
