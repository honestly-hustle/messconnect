/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Brinjal: brand and actions
        primary: {
          DEFAULT: '#6B2D5C',
          50: '#FAF3F8', 100: '#F3E3EE', 200: '#E6C6DC', 300: '#D29DC1', 400: '#BA70A2',
          500: '#974A80', 600: '#6B2D5C', 700: '#59244C', 800: '#471C3D', 900: '#341430', 950: '#220C1F',
        },
        // Neutrals with a trace of plum, so they sit with the brand colour
        ink: {
          50: '#F7F6F8', 100: '#EFEDF1', 200: '#E0DDE4', 300: '#C6C1CC', 400: '#8F8898', 500: '#6A6373',
          600: '#524C5A', 700: '#3D3844', 800: '#2A2630', 900: '#1C1921', 950: '#131117',
        },
        // Turmeric: ratings and highlights
        warning: {
          DEFAULT: '#E9A20F',
          50: '#FFF8E6', 100: '#FEEDC0', 200: '#FCDD8B', 300: '#F9C94F', 400: '#F5B82E',
          500: '#E9A20F', 600: '#A86A04', 700: '#855305',
        },
        success: { DEFAULT: '#1F8A5B', 50: '#EAF7F0', 100: '#CDECDC', 300: '#7CCBA4', 400: '#4DB383', 500: '#1F8A5B', 600: '#187049', 700: '#13593A' },
        danger: { DEFAULT: '#C93A32', 50: '#FDF1F0', 100: '#FADDDA', 300: '#EE9C96', 400: '#E4716A', 500: '#C93A32', 600: '#B02E27', 700: '#8E231E' },
      },
      fontFamily: {
        sans: ['"Figtree Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque Variable"', '"Figtree Variable"', 'ui-sans-serif', 'sans-serif'],
      },
      boxShadow: { lift: '0 12px 32px -8px rgb(34 12 31 / 0.28)' },
      keyframes: {
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        'sheet-in': { from: { transform: 'translateY(24px)', opacity: 0 }, to: { transform: 'translateY(0)', opacity: 1 } },
      },
      animation: { 'fade-in': 'fade-in 0.18s ease-out', 'sheet-in': 'sheet-in 0.24s cubic-bezier(0.2, 0.8, 0.2, 1)' },
    },
  },
  plugins: [],
};
