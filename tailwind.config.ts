import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Geist', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        canvas: '#F8F9FC',
        surface: '#FFFFFF',
        primary: {
          DEFAULT: '#635BFF',
          hover: '#5145E5',
        },
        border: '#E8EAF0',
        foreground: '#18181B',
        muted: {
          foreground: '#71717A',
        },
        success: '#16A34A',
        warning: '#EA580C',
        danger: '#DC2626',
      },
      borderRadius: {
        xl: '12px',
        lg: '8px',
      },
    },
  },
  plugins: [],
};

export default config;
