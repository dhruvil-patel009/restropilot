import { createConfig } from '../../eslint.config.mjs';

export default [
  ...createConfig({ react: true }),
  {
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
];
