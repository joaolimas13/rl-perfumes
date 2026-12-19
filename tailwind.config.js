/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        ouro: { 50: '#fbf6ea', 100: '#f3e6c4', 300: '#dcbd7a', 400: '#cda65a', 500: '#b8914a', 600: '#9a7638', 700: '#7a5c2b' },
        creme: { 50: '#fdfbf7', 100: '#faf7f2', 200: '#f1ebe1', 300: '#e4dccd' },
        cafe: { 700: '#3a322c', 800: '#26201c', 900: '#1c1815', 950: '#161311' },
      },
    },
  },
  plugins: [],
}
