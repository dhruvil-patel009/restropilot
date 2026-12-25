import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, sha256Hex } from '../_shared/supabase.ts';

interface StorageImageRef {
  id: string;
  storagePath?: string | null;
  signedUrl?: string | null;
  isPrimary: boolean;
  sortOrder: number;
  altText: string | null;
}

interface PublicCategoryRef {
  id: string;
  parentCategoryId: string | null;
  name: string;
  slug: string;
  description: string | null;
  imagePath?: string | null;
  imageUrl?: string | null;
  iconName: string | null;
  sortOrder: number;
  translations: Record<string, unknown>;
}

interface PublicItemRef {
  id: string;
  images: StorageImageRef[];
  [key: string]: unknown;
}

interface PublicMenuRpcResponse {
  status: string;
  message: string;
  syncChannelKey?: string;
  menuRevision?: number;
  fetchedAt?: string;
  restaurant?: {
    logoPath?: string | null;
    coverPath?: string | null;
    logoUrl?: string | null;
    coverUrl?: string | null;
    [key: string]: unknown;
  };
  table?: Record<string, unknown>;
  weeklyHours?: unknown[];
  specialHours?: unknown[];
  categories?: PublicCategoryRef[];
  items?: PublicItemRef[];
  addonGroups?: unknown[];
  schedules?: unknown[];
}

function getClientIp(req: Request): string {
  const cf = req.headers.get('cf-connecting-ip');
  if (cf && cf.trim()) return cf.trim();
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded && forwarded.trim()) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return 'unknown';
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: getCorsHeaders(req) });
  }

  if (req.method !== 'GET') {
    return jsonResponse(req, 405, { error: 'Method not allowed' });
  }

  const url = new URL(req.url);
  const token = (url.searchParams.get('token') ?? '').trim();

  if (!token || token.length < 16 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return jsonResponse(req, 400, {
      status: 'INVALID',
      message: 'This QR code is not recognized. Please ask restaurant staff for assistance.',
    });
  }

  const serviceClient = createServiceClient();
  const ipHash = await sha256Hex(`${getClientIp(req)}::public_menu_v1`);

  const { data, error } = await serviceClient.rpc('get_public_customer_menu_by_token', {
    p_token: token,
    p_client_ip_hash: ipHash,
  });

  if (error || !data) {
    return jsonResponse(req, 500, {
      status: 'INVALID',
      message: 'Unable to load the restaurant menu right now. Please try again shortly.',
    });
  }

  const result = data as PublicMenuRpcResponse;

  if (result.status === 'RATE_LIMITED') {
    return new Response(JSON.stringify(result), {
      status: 429,
      headers: {
        ...getCorsHeaders(req),
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  }

  if (result.status !== 'VALID' || !result.restaurant) {
    const httpStatus = result.status === 'INVALID' ? 404 : 403;
    return new Response(JSON.stringify(result), {
      status: httpStatus,
      headers: {
        ...getCorsHeaders(req),
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  }

  // Batch-sign private restaurant-assets paths in a single request and strip internal storage keys
  const pathsToSign = new Set<string>();
  if (result.restaurant.logoPath) pathsToSign.add(result.restaurant.logoPath);
  if (result.restaurant.coverPath) pathsToSign.add(result.restaurant.coverPath);

  for (const cat of result.categories ?? []) {
    if (cat.imagePath) pathsToSign.add(cat.imagePath);
  }
  for (const item of result.items ?? []) {
    for (const img of item.images ?? []) {
      if (img.storagePath) pathsToSign.add(img.storagePath);
    }
  }

  const signedUrlMap = new Map<string, string>();
  const uniquePaths = Array.from(pathsToSign);
  if (uniquePaths.length > 0) {
    const { data: signedList } = await serviceClient.storage
      .from('restaurant-assets')
      .createSignedUrls(uniquePaths, 3600);
    for (const entry of signedList ?? []) {
      if (entry.path && entry.signedUrl) {
        signedUrlMap.set(entry.path, entry.signedUrl);
      }
    }
  }

  const { logoPath, coverPath, ...safeRestaurant } = result.restaurant;

  const safeCategories = (result.categories ?? []).map((cat) => {
    const { imagePath, ...rest } = cat;
    return {
      ...rest,
      imageUrl: imagePath ? (signedUrlMap.get(imagePath) ?? null) : null,
    };
  });

  const safeItems = (result.items ?? []).map((item) => ({
    ...item,
    images: (item.images ?? []).map((img) => {
      const { storagePath, ...restImg } = img;
      return {
        ...restImg,
        signedUrl: storagePath ? (signedUrlMap.get(storagePath) ?? null) : null,
      };
    }),
  }));

  const safeBody = {
    status: result.status,
    message: result.message,
    syncChannelKey: result.syncChannelKey,
    menuRevision: result.menuRevision,
    fetchedAt: result.fetchedAt,
    restaurant: {
      ...safeRestaurant,
      logoUrl: logoPath ? (signedUrlMap.get(logoPath) ?? null) : null,
      coverUrl: coverPath ? (signedUrlMap.get(coverPath) ?? null) : null,
    },
    table: result.table,
    weeklyHours: result.weeklyHours ?? [],
    specialHours: result.specialHours ?? [],
    categories: safeCategories,
    items: safeItems,
    addonGroups: result.addonGroups ?? [],
    schedules: result.schedules ?? [],
  };

  return new Response(JSON.stringify(safeBody), {
    status: 200,
    headers: {
      ...getCorsHeaders(req),
      'Content-Type': 'application/json',
      'Cache-Control': 'private, max-age=15',
    },
  });
});
