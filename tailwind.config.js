/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Salogi blue, used as flat fields
        brand: {
          50: '#EDF0FB', 100: '#D8DEF6', 200: '#B0BCEC', 300: '#7D90DD', 400: '#3F5BCB',
          500: '#1636BE', 600: '#0022B5', 700: '#001C96', 800: '#00167A', 900: '#0A1240', 950: '#060B2B',
        },
        // Signal orange, used for actions only
        accent: { 50: '#FFF3EA', 100: '#FFE2CC', 400: '#FF7F2A', 500: '#FA6400', 600: '#D95500' },
        // concrete & steel neutrals (cool, warehouse floor)
        ink: { 900: '#0A1240', 700: '#2B3150', 500: '#5A6276', 400: '#868DA0', 300: '#AEB3C2', 200: '#D9DCE3', 100: '#E6E8ED', 50: '#ECEEF1' },
      },
      fontFamily: {
        display: ['Archivo', 'system-ui', 'sans-serif'],
        sans: ['Archivo', 'system-ui', 'sans-serif'],
        sign: ['Caveat', 'cursive'],
      },
      boxShadow: {
        soft: '0 1px 0 rgba(10,18,64,.06)',
        lift: '0 12px 32px -12px rgba(10,18,64,.28)',
        glow: 'none',
        float: '0 24px 60px -24px rgba(6,11,43,.55)',
      },
      borderRadius: { '4xl': '2rem' },
    },
  },
  plugins: [],
};
