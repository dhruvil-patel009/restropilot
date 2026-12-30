import { slugify } from '@restropilot/utils';

export interface GenerateDishImageOptions {
  dishName: string;
  categoryName?: string;
  isVeg?: boolean;
}

const DISH_ALIAS_MAP: Record<string, string> = {
  nodles: 'noodles',
  noodle: 'noodles',
  hakka: 'hakka noodles',
  papad: 'papadam',
  papadum: 'papadam',
  panner: 'paneer',
  biriyani: 'biryani',
  chaas: 'chaas buttermilk',
  panipuri: 'pani puri',
  momos: 'momo dumpling',
  momo: 'momo dumpling',
  pavbhaji: 'pav bhaji',
  manchurian: 'manchurian dish',
  chilli: 'chilli paneer',
  gulabjamun: 'gulab jamun',
  chole: 'chole bhature',
  bhajiya: 'pakora',
  bhajia: 'pakora',
};

const FOOD_DRINK_KEYWORDS = [
  'dish',
  'food',
  'cuisine',
  'snack',
  'bread',
  'flatbread',
  'curry',
  'soup',
  'noodle',
  'rice',
  'drink',
  'beverage',
  'tea',
  'coffee',
  'juice',
  'dessert',
  'sweet',
  'cake',
  'pastry',
  'salad',
  'sandwich',
  'burger',
  'pizza',
  'pasta',
  'lentil',
  'chicken',
  'paneer',
  'cheese',
  'meal',
  'appetizer',
  'starter',
  'condiment',
  'sauce',
  'chutney',
  'pickle',
  'bakery',
  'milk',
  'shake',
  'smoothie',
  'lassi',
  'buttermilk',
  'soda',
  'mocktail',
  'papad',
  'papadam',
  'roti',
  'naan',
  'paratha',
  'dal',
  'biryani',
  'pulao',
  'tikka',
  'kebab',
  'samosa',
  'pakora',
  'dosa',
  'idli',
  'vada',
  'chaat',
  'halwa',
  'kulfi',
  'jalebi',
  'dumpling',
  'culinary',
  'edible',
  'fried',
  'baked',
  'grilled',
  'roasted',
  'steamed',
  'spicy',
];

function normalizeDishQuery(rawName: string): string {
  const words = rawName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => DISH_ALIAS_MAP[w] ?? w);
  return words.join(' ').trim() || rawName.trim();
}

function isFoodOrDrinkPage(title?: string, description?: string): boolean {
  const text = `${title ?? ''} ${description ?? ''}`.toLowerCase();
  return FOOD_DRINK_KEYWORDS.some((kw) => text.includes(kw));
}

/**
 * Fetches a verified food or drink photograph for a dish name using free,
 * no-key, CORS-enabled public sources (Wikipedia PageImages with food-topic
 * verification + TheMealDB), falling back to a styled Canvas card if no match.
 */
export async function generateDishImageFile(
  options: GenerateDishImageOptions
): Promise<{ file: File; source: 'ai' | 'fallback' }> {
  const cleanName = options.dishName.trim() || 'Signature Dish';
  const normalized = normalizeDishQuery(cleanName);
  const fileBase = slugify(cleanName) || 'dish';

  // 1. Try Wikipedia PageImages (strictly filtered to food/drink articles)
  const wikiUrl = await findWikipediaDishImage(normalized);
  if (wikiUrl) {
    const file = await fetchImageUrlAsFile(wikiUrl, fileBase);
    if (file) return { file, source: 'ai' };
  }

  // 2. Try TheMealDB (100% food & drink database)
  const mealDbUrl = await findTheMealDbImage(normalized, options.categoryName);
  if (mealDbUrl) {
    const file = await fetchImageUrlAsFile(mealDbUrl, fileBase);
    if (file) return { file, source: 'ai' };
  }

  // 3. Fallback: local Canvas dish card
  const fallbackFile = await renderFallbackDishCanvasFile(cleanName, fileBase, options.isVeg);
  return { file: fallbackFile, source: 'fallback' };
}

async function fetchWithTimeout(url: string, timeoutMs = 7000): Promise<Response | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchImageUrlAsFile(imageUrl: string, fileBase: string): Promise<File | null> {
  const res = await fetchWithTimeout(imageUrl, 9000);
  if (!res || !res.ok) return null;
  try {
    const blob = await res.blob();
    if (blob.size < 2500) return null;
    const mime =
      blob.type === 'image/png'
        ? 'image/png'
        : blob.type === 'image/webp'
          ? 'image/webp'
          : 'image/jpeg';
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    return new File([blob], `${fileBase}.${ext}`, { type: mime });
  } catch {
    return null;
  }
}

const DRINK_HINTS = [
  'chai',
  'tea',
  'coffee',
  'latte',
  'cappuccino',
  'espresso',
  'lassi',
  'chaas',
  'buttermilk',
  'juice',
  'shake',
  'smoothie',
  'soda',
  'mojito',
  'mocktail',
  'lemonade',
  'milk',
  'drink',
  'beverage',
];

async function findWikipediaDishImage(normalizedName: string): Promise<string | null> {
  const words = normalizedName
    .split(/\s+/)
    .filter((w) => w.length > 2 && !['gravy', 'dry', 'special', 'veg', 'non'].includes(w));
  const isDrink = DRINK_HINTS.some((d) => normalizedName.includes(d));

  const queries = Array.from(
    new Set([
      normalizedName,
      isDrink ? `${normalizedName} drink` : `${normalizedName} dish`,
      isDrink ? `${normalizedName} beverage` : `${normalizedName} food`,
      ...(words.length > 0
        ? [words.join(' '), isDrink ? `${words[0]!} drink` : `${words[0]!} food`]
        : []),
    ])
  );

  for (const q of queries) {
    const apiUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      q
    )}&gsrlimit=6&prop=pageimages|description&pithumbsize=640&format=json&origin=*`;
    const res = await fetchWithTimeout(apiUrl, 6000);
    if (!res || !res.ok) continue;
    try {
      const json = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              index?: number;
              title?: string;
              description?: string;
              thumbnail?: { source?: string };
            }
          >;
        };
      };
      const pages = Object.values(json.query?.pages ?? {}).sort(
        (a, b) => (a.index ?? 99) - (b.index ?? 99)
      );
      for (const page of pages) {
        const src = page.thumbnail?.source;
        if (!src) continue;
        const lower = src.toLowerCase();
        if (lower.includes('.svg') || lower.includes('logo') || lower.includes('icon')) continue;
        if (!isFoodOrDrinkPage(page.title, page.description)) continue;
        return src;
      }
    } catch {
      continue;
    }
  }
  return null;
}

async function findTheMealDbImage(
  normalizedName: string,
  categoryName?: string
): Promise<string | null> {
  const keywords = normalizedName.split(/\s+/).filter((w) => w.length > 2);
  const candidates = Array.from(
    new Set([normalizedName, ...keywords, ...(categoryName ? [categoryName] : [])])
  );

  for (const term of candidates) {
    const res = await fetchWithTimeout(
      `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(term)}`,
      6000
    );
    if (!res || !res.ok) continue;
    try {
      const json = (await res.json()) as { meals?: Array<{ strMealThumb?: string }> | null };
      const thumb = json.meals?.[0]?.strMealThumb;
      if (thumb) return thumb;
    } catch {
      continue;
    }
  }
  return null;
}

async function renderFallbackDishCanvasFile(
  dishName: string,
  fileBase: string,
  isVeg?: boolean
): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 640, 480);
    grad.addColorStop(0, '#1C1917');
    grad.addColorStop(0.55, '#292524');
    grad.addColorStop(1, '#451A03');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 480);

    const glow = ctx.createRadialGradient(320, 210, 20, 320, 210, 180);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.25)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 640, 480);

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(320, 205, 92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(320, 205, 72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FBBF24';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dishName.slice(0, 2).toUpperCase(), 320, 207);

    ctx.fillStyle = '#FAF7EE';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(dishName.slice(0, 30), 320, 345);

    if (isVeg !== undefined) {
      ctx.fillStyle = isVeg ? '#4ADE80' : '#FB923C';
      ctx.font = '600 14px sans-serif';
      ctx.fillText(isVeg ? 'VEGETARIAN' : 'CHEF SPECIAL', 320, 380);
    }
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to generate dish image'));
    }, 'image/png');
  });

  return new File([blob], `${fileBase}-card.png`, { type: 'image/png' });
}
