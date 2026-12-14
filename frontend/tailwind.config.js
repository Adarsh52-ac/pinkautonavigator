/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        pinkride: {
          pink: '#EC4899',
          violet: '#7C3AED',
          dark: '#4C1D95',
          lightPink: '#FCE7F3',
          lightViolet: '#EDE9FE',
          bg: '#FFF7FC',
          text: '#1F2937',
        },
      },
      fontFamily: {
        sans: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 10px 30px -10px rgba(124, 58, 237, 0.14)',
        glow: '0 10px 25px -5px rgba(236, 72, 153, 0.35)',
      },
    },
  },
  plugins: [],
};
