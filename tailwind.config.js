/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#08080b',
        panel: 'rgba(18,18,24,0.75)',
        border: 'rgba(255,255,255,0.06)',
        borderStrong: 'rgba(255,255,255,0.1)',
        primary: '#a78bfa',
        primaryGlow: 'rgba(167,139,250,0.25)',
        danger: '#f87171',
        success: '#34d399',
        warn: '#fbbf24',
        text: '#f1f1f3',
        muted: '#8a8a92',
        dim: '#4a4a52',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
