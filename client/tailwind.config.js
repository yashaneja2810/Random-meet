/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        gray: {
          400: '#a3a8ae',
          500: '#858b91',
          600: '#656c73',
        },
        dark: {
          bg: '#111315',
          card: '#191c20',
          hover: '#23272c',
          border: '#34393f',
        },
        primary: {
          DEFAULT: '#d4d7da',
          dark: '#b8bdc2',
          light: '#f1f2f3',
        },
        accent: {
          green: '#8ac5a5',
          red: '#df8e8e',
          yellow: '#d8bc82',
        }
      },
      borderRadius: {
        'xl': '1rem',
        '2xl': '1.5rem',
        '3xl': '2rem',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'bounce-slow': 'bounce 2s infinite',
      }
    },
  },
  plugins: [],
}
