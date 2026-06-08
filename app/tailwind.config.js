/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Kartla tutarlı palette
      colors: {
        paper:    '#F7F2E8',
        cream:    '#ECE2D0',
        charcoal: '#2C2C2A',
        ink:      '#1A1A18',
        muted:    '#5F5E5A',
        hint:     '#888780',
        hair:     '#D3D1C7',
        red: {
          DEFAULT: '#A32D2D',
          soft:    '#E24B4A',
          dark:    '#791F1F',
        },
        amber: {
          DEFAULT: '#BA7517',
          soft:    '#EF9F27',
        },
        coral:    '#D85A30',
      },
      fontFamily: {
        serif: ['Cambria', 'Georgia', 'serif'],
        sans: ['Inter', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
