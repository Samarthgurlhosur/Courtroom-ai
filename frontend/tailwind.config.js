/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        court: {
          bg: '#0F0B08',
          walnut: '#23150D',
          'walnut-light': '#382215',
          cream: '#F7F4EE',
          ivory: '#FFFDF9',
          parchment: '#EADFC9',
          gold: '#E5A93C',
          'gold-light': '#FCD34D',
          navy: '#1A2942',
          'navy-light': '#253B5E',
          burgundy: '#5B1A22',
          'burgundy-light': '#80232F',
        }
      },
      fontFamily: {
        serif: ['Georgia', 'Cambria', '"Times New Roman"', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'court-card': '0 8px 32px 0 rgba(0, 0, 0, 0.45)',
        'court-gold': '0 0 25px -3px rgba(229, 169, 60, 0.35)',
        'court-navy': '0 0 25px -3px rgba(30, 58, 138, 0.35)',
        'court-burgundy': '0 0 25px -3px rgba(153, 27, 27, 0.35)',
      }
    },
  },
  plugins: [],
}
