/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        primary: {
          DEFAULT: '#0F172A',
          hover: '#1E293B',
        },
        brand: {
          DEFAULT: '#DC2626',
          hover: '#B91C1C',
          orange: '#EA580C',
          soft: '#FFF1F2',
          'orange-soft': '#FFF7ED',
        },
      },
      borderRadius: {
        '3xl': '1.25rem',
        '4xl': '1.5rem',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03)',
        'card-hover': '0 12px 28px -8px rgba(15, 23, 42, 0.10), 0 4px 10px -4px rgba(15, 23, 42, 0.04)',
        float: '0 20px 35px -10px rgba(15, 23, 42, 0.14), 0 8px 16px -8px rgba(15, 23, 42, 0.06)',
        bento: '0 1px 3px rgba(15, 23, 42, 0.05)',
        'bento-hover': '0 12px 28px -8px rgba(15, 23, 42, 0.10)',
        'glow-indigo': '0 4px 14px -4px rgba(220, 38, 38, 0.25)',
        'glow-brand': '0 4px 14px -4px rgba(220, 38, 38, 0.28)',
      },
      transitionTimingFunction: {
        modern: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
