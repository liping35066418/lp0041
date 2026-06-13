/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
      padding: {
        DEFAULT: '1rem',
        lg: '2rem',
      },
    },
    extend: {
      colors: {
        forest: {
          50: '#f1f8f4',
          100: '#ddeee3',
          200: '#bdddc9',
          300: '#8fc4a4',
          400: '#5ea57b',
          500: '#3d885e',
          600: '#2D5A3D',
          700: '#254932',
          800: '#203b2b',
          900: '#1c3125',
          950: '#0e1b13',
        },
        warmorange: {
          50: '#fef6ee',
          100: '#fcead6',
          200: '#f8d1ad',
          300: '#f3b179',
          400: '#ed8743',
          500: '#E8751A',
          600: '#d96113',
          700: '#b44a12',
          800: '#903b17',
          900: '#753316',
          950: '#3f1808',
        },
        earthbrown: {
          50: '#faf5f2',
          100: '#f2e8e0',
          200: '#e3cfc0',
          300: '#d1ae98',
          400: '#bc866d',
          500: '#ac6a51',
          600: '#9e5844',
          700: '#844538',
          800: '#3E2723',
          900: '#5c332d',
          950: '#321a17',
        },
        cream: {
          50: '#FFFCF3',
          100: '#FFF8E7',
          200: '#FFF0C9',
        },
        alertdanger: {
          500: '#C0392B',
          600: '#A93226',
        }
      },
      fontFamily: {
        serif: ['"Noto Serif SC"', 'serif'],
        sans: ['"Noto Sans SC"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'card': '0 2px 8px -2px rgba(45, 90, 61, 0.08), 0 8px 24px -8px rgba(45, 90, 61, 0.12)',
        'card-hover': '0 8px 24px -4px rgba(45, 90, 61, 0.15), 0 20px 40px -12px rgba(45, 90, 61, 0.2)',
        'glow-forest': '0 0 30px -5px rgba(61, 136, 94, 0.4)',
      },
      borderRadius: {
        'xl-custom': '1rem',
        '2xl-custom': '1.25rem',
      },
      animation: {
        'fade-in-up': 'fadeInUp 0.5s ease-out forwards',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
        'shimmer': 'shimmer 1.5s linear infinite',
        'float': 'float 3s ease-in-out infinite',
      },
      keyframes: {
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-1000px 0' },
          '100%': { backgroundPosition: '1000px 0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      backgroundImage: {
        'noise': "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E\")",
      },
    },
  },
  plugins: [],
};
