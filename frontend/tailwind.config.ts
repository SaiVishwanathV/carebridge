import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: {
            50: '#EFFCFC',
            100: '#D6F6F7',
            200: '#B2ECEF',
            500: '#1AA6B3',
            600: '#0E8492',
            700: '#0F6976',
            800: '#135560',
          },
          secondary: {
            50: '#F0F5FA',
            100: '#DCE7F3',
            600: '#2E5B97',
            800: '#1E3C66',
          },
          accent: {
            50: '#FDF4F2',
            600: '#C5482B',
            700: '#A43820',
          },
        },
        surface: {
          background: '#F8FAFC',
          card: '#FFFFFF',
          muted: '#F1F5F9',
        },
      },
      fontFamily: {
        display: ["'Plus Jakarta Sans'", "'Inter'", 'system-ui', 'sans-serif'],
        sans: ["'Inter'", 'system-ui', 'sans-serif'],
        mono: ["'JetBrains Mono'", 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
