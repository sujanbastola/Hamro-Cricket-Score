/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/pages/**/*.{js,jsx}', './src/components/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        pitch: {
          50: '#f6f9ff',
          100: '#e6eefb',
          200: '#c6d7f4',
          300: '#9ebae9',
          400: '#6f99da',
          500: '#4478c7',
          600: '#2e5ea8',
          700: '#224784',
          800: '#17315d',
          900: '#0d1b36'
        },
        scoreboard: {
          900: '#0b2d6b',
          800: '#17458f',
          700: '#2d5caf'
        },
        accent: '#dc143c'
      },
      boxShadow: {
        card: '0 18px 48px rgba(11, 45, 107, 0.14)'
      }
    }
  },
  plugins: []
};
