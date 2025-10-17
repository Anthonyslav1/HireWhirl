/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Primary brand colors
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
        },
        // Semantic colors that adapt to theme
        primary: {
          light: '#6366f1',
          dark: '#818cf8',
        },
        accent: {
          light: '#0ea5e9',
          dark: '#38bdf8',
        },
        background: {
          light: '#ffffff',
          'light-secondary': '#f8fafc',
          dark: '#0a0a0a',
          'dark-secondary': '#151515',
        },
        surface: {
          light: '#ffffff',
          'light-hover': '#f1f5f9',
          dark: '#1a1a1a',
          'dark-hover': '#262626',
        },
        border: {
          light: '#e2e8f0',
          'light-strong': '#cbd5e1',
          dark: '#262626',
          'dark-strong': '#404040',
        },
        text: {
          light: {
            primary: '#0f172a',
            secondary: '#475569',
            tertiary: '#94a3b8',
          },
          dark: {
            primary: '#f8fafc',
            secondary: '#cbd5e1',
            tertiary: '#64748b',
          },
        },
      },
      boxShadow: {
        soft: '0 10px 25px -10px rgba(99,102,241,0.4)',
        'soft-dark': '0 10px 25px -10px rgba(0,0,0,0.6)',
        'card-light': '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1)',
        'card-dark': '0 1px 3px 0 rgba(0, 0, 0, 0.4), 0 1px 2px -1px rgba(0, 0, 0, 0.5)',
        'glow': '0 0 20px rgba(99,102,241,0.3)',
        'glow-dark': '0 0 20px rgba(129,140,248,0.2)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}
