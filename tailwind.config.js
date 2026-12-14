/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: 'rgb(var(--yq-primary-rgb) / <alpha-value>)',
          dark: 'rgb(var(--yq-primary-dark-rgb) / <alpha-value>)',
          light: 'rgb(var(--yq-primary-soft-rgb) / <alpha-value>)',
          ink: 'rgb(var(--yq-primary-ink-rgb) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--yq-accent-rgb) / <alpha-value>)',
          dark: 'rgb(var(--yq-accent-strong-rgb) / <alpha-value>)',
          soft: 'rgb(var(--yq-primary-soft-rgb) / <alpha-value>)',
        },
        mustard: 'rgb(var(--yq-mustard-rgb) / <alpha-value>)',
        coral: 'rgb(var(--yq-coral-rgb) / <alpha-value>)',
        background: 'rgb(var(--yq-bg-rgb) / <alpha-value>)',
        surface: 'rgb(var(--yq-surface-rgb) / <alpha-value>)',
        surfaceMuted: 'rgb(var(--yq-surface-muted-rgb) / <alpha-value>)',
        foreground: 'rgb(var(--yq-text-primary-rgb) / <alpha-value>)',
        muted: 'rgb(var(--yq-surface-muted-rgb) / <alpha-value>)',
        mutedForeground: 'rgb(var(--yq-text-secondary-rgb) / <alpha-value>)',
        destructive: 'rgb(var(--yq-danger-rgb) / <alpha-value>)',
        success: 'rgb(var(--yq-success-rgb) / <alpha-value>)',
        border: 'rgb(var(--yq-border-rgb) / <alpha-value>)',
        hero: 'rgb(var(--yq-hero-bg-rgb) / <alpha-value>)',
        footer: 'rgb(var(--yq-footer-bg-rgb) / <alpha-value>)',
      },
      borderRadius: {
        section: '32px',
        surface: '27px',
        inner: '20px',
        control: '16px',
        pill: '9999px',
      },
      boxShadow: {
        card: 'var(--yq-shadow-card)',
        modal: 'var(--yq-shadow-modal)',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        heading: ['"Be Vietnam Pro"', 'sans-serif'],
      }
    },
  },
  plugins: [],
};
