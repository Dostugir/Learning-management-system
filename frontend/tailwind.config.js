/**
 * Tailwind CSS Configuration for SmartLearn LMS
 * 
 * Defines the custom color palette, font families, and content paths
 * used across the entire application. The primary blue and secondary
 * emerald create a modern, education-focused design language.
 */

/** @type {import('tailwindcss').Config} */
export default {
  /* ── Content paths — Tailwind scans these for class names ── */
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],

  /* ── Theme customisation ─────────────────────────────────── */
  theme: {
    extend: {
      /* Custom brand colours */
      colors: {
        primary: {
          50:  '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          300: '#93C5FD',
          400: '#60A5FA',
          500: '#3B82F6', // Main primary blue
          600: '#2563EB',
          700: '#1D4ED8',
          800: '#1E40AF',
          900: '#1E3A8A',
        },
        secondary: {
          50:  '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981', // Main secondary emerald
          600: '#059669',
          700: '#047857',
          800: '#065F46',
          900: '#064E3B',
        },
        dark: {
          50:  '#F9FAFB',
          100: '#F3F4F6',
          200: '#E5E7EB',
          300: '#D1D5DB',
          400: '#9CA3AF',
          500: '#6B7280',
          600: '#4B5563',
          700: '#374151',
          800: '#1F2937', // Main dark
          900: '#111827',
        },
      },

      /* Extended font stack */
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['Poppins', 'Inter', 'sans-serif'],
      },

      /* Extra box shadows for cards and modals */
      boxShadow: {
        card: '0 4px 6px -1px rgba(0,0,0,0.06), 0 2px 4px -2px rgba(0,0,0,0.06)',
        'card-hover': '0 20px 25px -5px rgba(0,0,0,0.08), 0 8px 10px -6px rgba(0,0,0,0.06)',
      },
    },
  },

  plugins: [],
};
