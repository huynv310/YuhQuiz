/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2563EB',
          dark: '#1D4ED8',
          light: '#EFF6FF',
        },
        accent: {
          DEFAULT: '#EA580C',
          dark: '#C2410C',
        },
        background: '#F8FAFC',
        surface: '#FFFFFF',
        foreground: '#0F172A',
        muted: '#F1F5F9',
        mutedForeground: '#475569',
        destructive: '#DC2626',
        success: '#16A34A',
        border: '#E2E8F0',
      },
      borderRadius: {
        surface: '24px',
        inner: '16px',
        pill: '9999px',
      },
      boxShadow: {
        card: '0 4px 16px -4px rgba(15, 23, 42, 0.06)',
        modal: '0 24px 48px -12px rgba(15, 23, 42, 0.18)',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        heading: ['"Be Vietnam Pro"', 'sans-serif'],
      }
    },
  },
  plugins: [],
};
