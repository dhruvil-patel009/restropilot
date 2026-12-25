import * as React from 'react';

export type Theme = 'light' | 'dark' | 'system';

export type OrbitThemePreset = 'orbit-dark' | 'ivory-luxe' | 'midnight-ocean' | 'royal-graphite';

export const ORBIT_THEME_PRESETS: Array<{
  id: OrbitThemePreset;
  name: string;
  tagline: string;
  modeDefault: 'light' | 'dark';
  swatches: [string, string, string, string];
}> = [
  {
    id: 'ivory-luxe',
    name: 'Ivory Luxe',
    tagline: 'Warm Ivory & Editorial Indigo (Primary Light)',
    modeDefault: 'light',
    swatches: ['#F7F5EF', '#FFFFFF', '#4338CA', '#EA580C'],
  },
  {
    id: 'orbit-dark',
    name: 'Orbit Dark',
    tagline: 'Deep Obsidian & Electric Violet (Primary Dark)',
    modeDefault: 'dark',
    swatches: ['#090E1A', '#151D30', '#8B5CF6', '#FF7849'],
  },
  {
    id: 'midnight-ocean',
    name: 'Midnight Ocean',
    tagline: 'Deep Marine Navy & Cyan Pulse',
    modeDefault: 'dark',
    swatches: ['#07111F', '#0E1C30', '#0EA5E9', '#F59E0B'],
  },
  {
    id: 'royal-graphite',
    name: 'Royal Graphite',
    tagline: 'Charcoal Obsidian & Amethyst Contrast',
    modeDefault: 'dark',
    swatches: ['#101014', '#1B1B22', '#A855F7', '#10B981'],
  },
];

interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: 'light' | 'dark';
  themePreset: OrbitThemePreset;
  setTheme: (theme: Theme) => void;
  setThemePreset: (preset: OrbitThemePreset) => void;
  setRestaurantAccentHex: (hex: string | null) => void;
}

const ThemeContext = React.createContext<ThemeContextValue | undefined>(undefined);

export interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
  defaultPreset?: OrbitThemePreset;
  storageKey?: string;
}

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function hexToHslTuple(hex: string): string | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export function ThemeProvider({
  children,
  defaultTheme = 'light',
  defaultPreset = 'ivory-luxe',
  storageKey = 'restropilot-theme',
}: ThemeProviderProps) {
  const presetStorageKey = `${storageKey}-preset`;

  const [theme, setThemeState] = React.useState<Theme>(() => {
    if (typeof window === 'undefined') return defaultTheme;
    const stored = window.localStorage.getItem(storageKey);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }
    return defaultTheme;
  });

  const [themePreset, setThemePresetState] = React.useState<OrbitThemePreset>(() => {
    if (typeof window === 'undefined') return defaultPreset;
    const stored = window.localStorage.getItem(presetStorageKey);
    if (
      stored === 'orbit-dark' ||
      stored === 'ivory-luxe' ||
      stored === 'midnight-ocean' ||
      stored === 'royal-graphite'
    ) {
      return stored;
    }
    return defaultPreset;
  });

  const [systemPref, setSystemPref] = React.useState<'light' | 'dark'>(getSystemTheme);
  const [restaurantAccentHex, setRestaurantAccentHex] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemPref(media.matches ? 'dark' : 'light');
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  const resolvedTheme: 'light' | 'dark' = theme === 'system' ? systemPref : theme;
  const activePreset: OrbitThemePreset =
    themePreset === 'midnight-ocean' || themePreset === 'royal-graphite'
      ? themePreset
      : resolvedTheme === 'dark'
        ? 'orbit-dark'
        : 'ivory-luxe';

  React.useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(resolvedTheme);
    root.setAttribute('data-orbit-theme', activePreset);

    if (restaurantAccentHex) {
      const tuple = hexToHslTuple(restaurantAccentHex);
      if (tuple) {
        root.style.setProperty('--orbit-ember', tuple);
      }
    } else {
      root.style.removeProperty('--orbit-ember');
    }
  }, [resolvedTheme, activePreset, restaurantAccentHex]);

  const setTheme = React.useCallback(
    (nextTheme: Theme) => {
      setThemeState(nextTheme);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(storageKey, nextTheme);
      }
      if (
        (nextTheme === 'dark' && themePreset === 'ivory-luxe') ||
        (nextTheme === 'light' && themePreset === 'orbit-dark')
      ) {
        const paired: OrbitThemePreset = nextTheme === 'dark' ? 'orbit-dark' : 'ivory-luxe';
        setThemePresetState(paired);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(presetStorageKey, paired);
        }
      }
    },
    [storageKey, presetStorageKey, themePreset]
  );

  const setThemePreset = React.useCallback(
    (preset: OrbitThemePreset) => {
      setThemePresetState(preset);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(presetStorageKey, preset);
      }
      if (preset === 'ivory-luxe') {
        setThemeState('light');
        if (typeof window !== 'undefined') window.localStorage.setItem(storageKey, 'light');
      } else if (preset === 'orbit-dark') {
        setThemeState('dark');
        if (typeof window !== 'undefined') window.localStorage.setItem(storageKey, 'dark');
      }
    },
    [storageKey, presetStorageKey]
  );

  const value = React.useMemo(
    () => ({
      theme,
      resolvedTheme,
      themePreset: activePreset,
      setTheme,
      setThemePreset,
      setRestaurantAccentHex,
    }),
    [theme, resolvedTheme, activePreset, setTheme, setThemePreset]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = React.useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
