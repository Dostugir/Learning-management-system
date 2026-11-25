/**
 * Tailwind CSS Configuration for SmartLearn Academy
 *
 * Academic Authority + Career Tech Design Token System:
 * - Primary: Deep Petrol (#0B2B34) & Academic Teal (#0F5257)
 * - Accent: Terracotta Flame (#C84B31) for high-intent CTAs
 * - Gold: Scholar Gold (#C98A16) for verified credentials & honors
 * - AI: Cobalt Indigo (#4338CA) reserved exclusively for AI features
 * - Surface: Warm Alabaster (#F7F6F2) & Crisp White (#FFFFFF)
 */

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],

  theme: {
    extend: {
      colors: {
        primary: {
          50:  '#EFF7F7',
          100: '#D7ECEC',
          200: '#B0D9D9',
          300: '#7EBFBF',
          400: '#499F9F',
          500: '#1D7C80',
          600: '#0F5257', // Academic Teal
          700: '#0C4449',
          800: '#0A3D42', // Abyssal Hover
          900: '#0B2B34', // Deep Petrol
          950: '#061A20',
        },
        secondary: {
          50:  '#E7F6EF',
          100: '#C6EBDA',
          200: '#91D7B8',
          300: '#57BF93',
          400: '#27A172',
          500: '#138A5C',
          600: '#0F764A', // Verified Success Green
          700: '#0C5F3C',
          800: '#09492F',
          900: '#063623',
        },
        accent: {
          50:  '#FDF3F0',
          100: '#FCE4DC',
          200: '#F7C6B6',
          300: '#F09D84',
          400: '#E57554',
          500: '#DC5B3E',
          600: '#C84B31', // Terracotta Flame CTA
          700: '#A93B24', // Burnt Sienna Hover
          800: '#892E1C',
          900: '#6E2517',
        },
        gold: {
          50:  '#FEF7E6',
          100: '#FDECC4',
          200: '#FBD789',
          300: '#F5BE4E',
          400: '#E5A93B',
          500: '#C98A16', // Scholar Gold
          600: '#A86F0E',
          700: '#84540A',
          800: '#68410B',
        },
        ai: {
          50:  '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          500: '#4F46E5',
          600: '#4338CA', // Cobalt Indigo (AI exclusive)
          700: '#3730A3',
          900: '#1E1B4B',
        },
        surface: {
          canvas: '#F7F6F2',
          card: '#FFFFFF',
          sand: '#EFECE6',
          border: '#E2DFD7',
          classroom: '#0D1518',
          classroomPanel: '#142025',
        },
        dark: {
          50:  '#F7F6F2',
          100: '#EFECE6',
          200: '#E2DFD7',
          300: '#C4C9D0',
          400: '#8C95A1',
          500: '#636C77', // Graphite Gray
          600: '#4D5663',
          700: '#3B434E', // Slate Ink
          800: '#1F2937',
          900: '#161B22', // Charcoal Ink
        },
      },

      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Newsreader"', 'Georgia', 'serif'],
        heading: ['"Newsreader"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },

      boxShadow: {
        card: '0 1px 3px 0 rgba(11, 43, 52, 0.06), 0 1px 2px -1px rgba(11, 43, 52, 0.04)',
        'card-hover': '0 14px 28px -8px rgba(11, 43, 52, 0.12), 0 4px 10px -4px rgba(11, 43, 52, 0.06)',
        modal: '0 24px 48px -12px rgba(11, 43, 52, 0.24)',
      },
    },
  },

  plugins: [],
};
