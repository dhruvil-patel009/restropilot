import type { Config } from 'tailwindcss';
import uiPreset from '@restropilot/ui/tailwind.preset';

const config: Config = {
  presets: [uiPreset],
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
    '../../packages/auth/src/**/*.{ts,tsx}',
  ],
};

export default config;
