import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}', '../../packages/ui/src/**/*.{ts,tsx}', '../../packages/game-templates/src/renderers/**/*.{ts,tsx}'],
  theme: { extend: {} },
  plugins: [],
};

export default config;
