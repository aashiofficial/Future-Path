/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Midnight Ink × Electric Lime × Warm Ivory
        background: '#0D1117',
        surface: {
          50:  '#151B23',
          100: '#0D1117',
          200: '#1C242C',
          300: '#2A333D',
        },
        ink: {
          900: '#0D1117',
          800: '#151B23',
          700: '#1C242C',
          600: '#2A333D',
          500: '#3A4552',
        },
        ivory: '#F5F3EA',
        grey:   '#9BA3AE',
        lime: {
          50:  '#FBF7D9',
          100: '#F2EFA0',
          200: '#E6E276',
          300: '#D6DC4A',
          400: '#C7F36B',
          500: '#A9D94E',
          600: '#86B83A',
        },
        periwinkle: {
          50:  '#EFE9FF',
          100: '#DCD3FF',
          200: '#B9A9FF',
          300: '#9DA7FF',
          400: '#7A86E6',
          500: '#5C68D1',
          600: '#4752A6',
        },
        amber: {
          400: '#F4C95D',
          500: '#E8B24A',
        },
        mint: '#7FE0B5',
        coral: '#FF7676',
        accent: {
          purple: '#9DA7FF',
          cyan:   '#7FE0B5',
          amber:  '#F4C95D',
          rose:   '#FF7676',
        },
        // shadcn-style semantic aliases (kept for opt-in usage)
        border:        'rgba(42, 51, 61, 0.6)',
        input:         'rgba(42, 51, 61, 0.6)',
        ring:          'rgba(199, 243, 107, 0.4)',
        card:          '#151B23',
        popover:       '#151B23',
        primary:       '#C7F36B',
        primaryForeground: '#0D1117',
        secondary:     '#1C242C',
        secondaryForeground: '#F5F3EA',
        muted:         '#1C242C',
        mutedForeground: '#9BA3AE',
        accent:        '#9DA7FF',
        accentForeground: '#0D1117',
        destructive:   '#FF7676',
        destructiveForeground: '#F5F3EA',
        foreground:    '#F5F3EA',
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Menlo', 'Monaco', 'Courier New', 'monospace'],
      },
      boxShadow: {
        'glow-lime':   '0 0 18px -4px rgba(199, 243, 107, 0.18)',
        'glow-periwinkle': '0 0 18px -4px rgba(157, 167, 255, 0.18)',
      },
      animation: {
        'pulse-subtle':     'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'pulse-lime':       'pulse 2.2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'pulse-periwinkle': 'pulse 2.6s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
}
