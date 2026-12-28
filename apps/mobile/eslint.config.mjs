import { createConfig } from '../../eslint.config.mjs';

const base = createConfig({ react: true });

export default [
  {
    ignores: ['android/**', 'release/**', '.expo/**', 'metro.config.js', 'babel.config.js'],
  },
  ...base,
];
