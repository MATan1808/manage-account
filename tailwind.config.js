/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          950: '#09090b',
          900: '#111114',
          850: '#16161b',
          800: '#1c1c22',
          700: '#272730'
        }
      }
    }
  },
  plugins: []
};
