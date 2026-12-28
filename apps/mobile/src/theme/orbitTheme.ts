import React, { createContext, useContext, useState, useMemo } from 'react';
import { useColorScheme } from 'react-native';

export type OrbitThemeMode = 'dark' | 'light' | 'system';

export interface OrbitPalette {
  mode: 'dark' | 'light';
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  primary: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  text: string;
  textSecondary: string;
  success: string;
  warning: string;
  danger: string;
}

export const ORBIT_DARK: OrbitPalette = {
  mode: 'dark',
  background: '#090E1A',
  surface: '#151D30',
  surfaceElevated: '#1C263F',
  border: 'rgba(148, 163, 184, 0.16)',
  primary: '#8B5CF6',
  primarySoft: 'rgba(139, 92, 246, 0.18)',
  accent: '#FF7849',
  accentSoft: 'rgba(255, 120, 73, 0.18)',
  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
};

export const IVORY_LUXE: OrbitPalette = {
  mode: 'light',
  background: '#F7F5EF',
  surface: '#FFFFFF',
  surfaceElevated: '#F1EFE8',
  border: 'rgba(23, 32, 51, 0.10)',
  primary: '#4338CA',
  primarySoft: 'rgba(67, 56, 202, 0.10)',
  accent: '#EA580C',
  accentSoft: 'rgba(234, 88, 12, 0.12)',
  text: '#172033',
  textSecondary: '#475569',
  success: '#059669',
  warning: '#D97706',
  danger: '#DC2626',
};

interface ThemeContextValue {
  themeMode: OrbitThemeMode;
  setThemeMode: (mode: OrbitThemeMode) => void;
  palette: OrbitPalette;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeMode: 'dark',
  setThemeMode: () => {},
  palette: ORBIT_DARK,
});

export function OrbitThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState<OrbitThemeMode>('dark');

  const palette = useMemo(() => {
    const resolved =
      themeMode === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : themeMode;
    return resolved === 'light' ? IVORY_LUXE : ORBIT_DARK;
  }, [themeMode, systemScheme]);

  const value = useMemo(
    () => ({ themeMode, setThemeMode, palette }),
    [themeMode, palette]
  );

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useOrbitTheme() {
  return useContext(ThemeContext);
}
