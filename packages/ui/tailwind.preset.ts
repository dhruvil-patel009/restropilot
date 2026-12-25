import type { Config } from 'tailwindcss';

const preset: Partial<Config> = {
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'Inter',
          'Noto Sans Gujarati',
          'Noto Sans Devanagari',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
        heading: [
          'Outfit',
          'Manrope',
          'Inter',
          'Noto Sans Gujarati',
          'Noto Sans Devanagari',
          'system-ui',
          'sans-serif',
        ],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          dark: 'hsl(var(--primary-dark))',
          accent: 'hsl(var(--primary-glow))',
        },
        emeraldDeep: 'hsl(var(--sidebar))',
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        warning: {
          DEFAULT: 'hsl(var(--warning))',
          foreground: 'hsl(var(--warning-foreground))',
        },
        info: {
          DEFAULT: 'hsl(var(--info))',
          foreground: 'hsl(var(--info-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
          elevated: 'hsl(var(--card-elevated))',
        },
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar))',
          foreground: 'hsl(var(--sidebar-foreground))',
          muted: 'hsl(var(--sidebar-muted))',
        },
        orbit: {
          ember: 'hsl(var(--orbit-ember))',
          available: 'hsl(var(--status-available))',
          occupied: 'hsl(var(--status-occupied))',
          reserved: 'hsl(var(--status-reserved))',
          cleaning: 'hsl(var(--status-cleaning))',
          preparing: 'hsl(var(--status-preparing))',
        },
      },
      borderRadius: {
        xl: 'calc(var(--radius) + 4px)',
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 3px)',
        sm: 'calc(var(--radius) - 6px)',
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgba(9, 14, 26, 0.06), 0 1px 3px 0 rgba(9, 14, 26, 0.04)',
        elevated: '0 12px 32px -8px rgba(9, 14, 26, 0.22), 0 4px 12px -4px rgba(9, 14, 26, 0.1)',
        glow: '0 0 0 1px hsl(var(--primary) / 0.24), 0 10px 28px -8px hsl(var(--primary) / 0.28)',
      },
    },
  },
};

export default preset;
