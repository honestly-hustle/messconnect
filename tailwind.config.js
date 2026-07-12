/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2563EB',
          50: '#EFF4FF', 100: '#DBE6FE', 200: '#BFD3FE', 300: '#93B4FD',
          400: '#608CFA', 500: '#3B6DF4', 600: '#2563EB', 700: '#1D4FCF',
          800: '#1E42A6', 900: '#1E3A83',
        },
        success: { DEFAULT: '#22C55E', 50: '#F0FDF4', 600: '#16A34A' },
        warning: { DEFAULT: '#F59E0B', 50: '#FFFBEB', 600: '#D97706' },
        danger:  { DEFAULT: '#EF4444', 50: '#FEF2F2', 600: '#DC2626' },
      },
      fontFamily: {
        sans: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Sora"', '"Inter"', 'ui-sans-serif', 'sans-serif'],
      },
      borderRadius: { xl2: '1.25rem' },
      boxShadow: {
        soft: '0 2px 10px 0 rgb(15 23 42 / 0.06)',
        softer: '0 1px 3px 0 rgb(15 23 42 / 0.05)',
        glow: '0 0 0 1px rgb(37 99 235 / 0.1), 0 4px 16px 0 rgb(37 99 235 / 0.12)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0, transform: 'translateY(4px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        'pop': { '0%': { transform: 'scale(0.96)' }, '100%': { transform: 'scale(1)' } },
      },
      animation: {
        'fade-in': 'fade-in 0.25s ease-out',
        'pop': 'pop 0.15s ease-out',
      },
    },
  },
  plugins: [],
};
