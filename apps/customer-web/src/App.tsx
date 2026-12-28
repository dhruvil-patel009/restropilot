import * as React from 'react';
import { Route, Routes } from 'react-router-dom';
import { Bell, Receipt, Search, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  BrandLogo,
  Button,
  FoodMenuCard,
  ResponsiveModal,
  StatusBadge,
  ThemeToggle,
  Toast,
} from '@restropilot/ui';
import { CustomerQrLandingPage } from './pages/CustomerQrLandingPage';
import { PublicFoodReadyPage } from './pages/PublicFoodReadyPage';
import { PublicDigitalReceiptPage } from './pages/PublicDigitalReceiptPage';

interface MenuItemPreview {
  id: string;
  category: 'Starters' | 'Main Course' | 'Beverages';
  name: string;
  description: string;
  pricePaise: number;
  isVeg: boolean;
  isPopular: boolean;
  isAvailable: boolean;
  accentColor: string;
}

const MENU_PREVIEW_ITEMS: MenuItemPreview[] = [
  {
    id: 'm1',
    category: 'Starters',
    name: 'Paneer Tikka',
    description: 'Char-grilled cottage cheese marinated in aromatic spices and mint chutney.',
    pricePaise: 28000,
    isVeg: true,
    isPopular: true,
    isAvailable: true,
    accentColor: '#16A34A',
  },
  {
    id: 'm2',
    category: 'Starters',
    name: 'Herb Roasted Chicken',
    description: 'Free-range chicken skewers glazed with roasted garlic and herbs.',
    pricePaise: 36000,
    isVeg: false,
    isPopular: true,
    isAvailable: true,
    accentColor: '#EA580C',
  },
  {
    id: 'm3',
    category: 'Main Course',
    name: 'Dal Makhani',
    description: 'Slow-simmered black lentils finished with cultured butter and cream.',
    pricePaise: 32000,
    isVeg: true,
    isPopular: true,
    isAvailable: true,
    accentColor: '#D97706',
  },
  {
    id: 'm4',
    category: 'Main Course',
    name: 'Butter Garlic Naan',
    description: 'Tandoor-baked leavened flatbread brushed with garlic butter.',
    pricePaise: 9500,
    isVeg: true,
    isPopular: false,
    isAvailable: true,
    accentColor: '#CA8A04',
  },
  {
    id: 'm5',
    category: 'Beverages',
    name: 'Mint Masala Chaas',
    description: 'Chilled spiced buttermilk with fresh mint and roasted cumin.',
    pricePaise: 9000,
    isVeg: true,
    isPopular: false,
    isAvailable: true,
    accentColor: '#0D9488',
  },
];

function DishSvgArtwork({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14" fill="none" aria-hidden="true">
      <circle cx="32" cy="34" r="22" fill={color} fillOpacity="0.14" stroke={color} strokeWidth="2" />
      <circle cx="32" cy="34" r="14" fill={color} fillOpacity="0.22" />
      <circle cx="27" cy="31" r="3" fill={color} />
      <circle cx="37" cy="35" r="2.5" fill={color} />
      <circle cx="31" cy="39" r="2" fill={color} />
    </svg>
  );
}

const CATEGORIES = ['All', 'Starters', 'Main Course', 'Beverages'] as const;

function CustomerMenuPreview() {
  const [search, setSearch] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState<(typeof CATEGORIES)[number]>('All');
  const [vegOnly, setVegOnly] = React.useState(false);
  const [activeItem, setActiveItem] = React.useState<MenuItemPreview | null>(null);
  const [previewCart, setPreviewCart] = React.useState<Record<string, number>>({ m1: 1 });
  const [toastMsg, setToastMsg] = React.useState<string | null>(null);

  const filteredItems = MENU_PREVIEW_ITEMS.filter((item) => {
    if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
    if (vegOnly && !item.isVeg) return false;
    if (search.trim() && !item.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  const cartCount = Object.values(previewCart).reduce((a, b) => a + b, 0);
  const cartTotalPaise = MENU_PREVIEW_ITEMS.reduce(
    (sum, item) => sum + (previewCart[item.id] ?? 0) * item.pricePaise,
    0
  );

  const addToPreviewCart = (id: string) => {
    setPreviewCart((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    setToastMsg('Added to local preview cart. Real ordering unlocks in Day 8+.');
  };

  return (
    <div className="min-h-screen bg-background pb-28 text-foreground">
      {/* Top Emerald Restaurant Header */}
      <header className="bg-emeraldDeep px-4 py-4 text-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <BrandLogo inverted subtitle="Emerald Spice Kitchen (Preview)" />
          <div className="flex items-center gap-2">
            <StatusBadge label="Table T-01" tone="emerald" className="bg-white/10 text-white border-white/20" />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Sticky Search & Category Navigation */}
      <div className="sticky top-0 z-20 border-b bg-card/95 px-4 py-3 backdrop-blur-sm">
        <div className="mx-auto max-w-2xl space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes..."
                aria-label="Search menu items"
                className="h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              aria-pressed={vegOnly}
              className={`h-10 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                vegOnly
                  ? 'border-primary bg-primary/10 text-primary-dark dark:text-primary-accent'
                  : 'bg-background text-muted-foreground'
              }`}
            >
              Veg Only
            </button>
          </div>

          <nav className="flex gap-1.5 overflow-x-auto pb-0.5" aria-label="Menu categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  selectedCategory === cat
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:text-foreground'
                }`}
              >
                {cat}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-5">
        {/* Table Service Quick Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3 shadow-subtle">
          <div className="flex items-center gap-2 text-xs">
            <UtensilsCrossed className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="font-semibold">Dine-In Preview</span>
            <StatusBadge label="No live orders" tone="warning" dot={false} />
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setToastMsg('Call Waiter is a preview control on Day 2.')}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Call Waiter</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setToastMsg('Request Bill is a preview control on Day 2.')}
            >
              <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Request Bill</span>
            </Button>
          </div>
        </div>

        {/* Popular Dishes / Filtered List */}
        <section className="space-y-3" aria-label="Menu items">
          {filteredItems.map((item) => (
            <FoodMenuCard
              key={item.id}
              name={item.name}
              description={item.description}
              priceFormatted={formatCurrencyFromPaise(item.pricePaise)}
              isVeg={item.isVeg}
              isPopular={item.isPopular}
              isAvailable={item.isAvailable}
              artwork={<DishSvgArtwork color={item.accentColor} />}
              onSelect={() => setActiveItem(item)}
              onAddPreview={() => addToPreviewCart(item.id)}
            />
          ))}
        </section>
      </main>

      {/* Sticky Cart Preview */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 p-3 backdrop-blur-sm">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 rounded-xl bg-emeraldDeep px-4 py-3 text-white shadow-elevated">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-primary-accent" aria-hidden="true" />
            <div className="leading-tight">
              <p className="text-xs text-emerald-200">Preview Cart · {cartCount} item(s)</p>
              <p className="font-heading text-sm font-bold">{formatCurrencyFromPaise(cartTotalPaise)}</p>
            </div>
          </div>
          <Button
            size="sm"
            disabled
            title="Real order submission arrives in Day 8+"
            className="bg-primary text-primary-foreground opacity-80"
          >
            Order Submission (Day 8+)
          </Button>
        </div>
      </div>

      {/* Item Detail Modal */}
      <ResponsiveModal
        open={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title={activeItem?.name ?? ''}
        description={activeItem?.category}
        footer={
          activeItem ? (
            <>
              <Button variant="outline" onClick={() => setActiveItem(null)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  addToPreviewCart(activeItem.id);
                  setActiveItem(null);
                }}
              >
                Add to Preview ({formatCurrencyFromPaise(activeItem.pricePaise)})
              </Button>
            </>
          ) : null
        }
      >
        {activeItem ? (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-20 w-20 items-center justify-center rounded-xl border bg-secondary/40">
                <DishSvgArtwork color={activeItem.accentColor} />
              </div>
              <p className="text-muted-foreground">{activeItem.description}</p>
            </div>
          </div>
        ) : null}
      </ResponsiveModal>

      {toastMsg ? (
        <div className="fixed bottom-24 right-4 z-50">
          <Toast title="Preview Action" description={toastMsg} tone="info" onClose={() => setToastMsg(null)} />
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/q/:token/*" element={<CustomerQrLandingPage />} />
      <Route path="/food-ready/:token" element={<PublicFoodReadyPage />} />
      <Route path="/receipt/:token" element={<PublicDigitalReceiptPage />} />
      <Route path="*" element={<CustomerMenuPreview />} />
    </Routes>
  );
}
