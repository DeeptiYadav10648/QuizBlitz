/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif']
      },
      colors: {
        arena: {
          bg: '#09061E',
          deep: '#120B36',
          surface: '#1A114B',
          card: '#1D1454',
          border: '#352682',
          violet: '#7C3AED',
          glow: '#A855F7'
        },
        answer: {
          red: '#E21B3C',
          blue: '#1368CE',
          yellow: '#D89E00',
          green: '#26890C'
        }
      },
      boxShadow: {
        glow: '0 0 36px rgba(124, 58, 237, 0.35)',
        card: '0 20px 50px rgba(4, 2, 18, 0.55)'
      }
    }
  },
  plugins: []
};
