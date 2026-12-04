/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: 'var(--text-main)',
        muted: 'var(--text-muted)',
        line: 'var(--border)',
        canvas: 'var(--bg-input)',
        accent: 'var(--accent)',
        'accent-dark': 'var(--accent-hover)',
        teal: 'var(--accent)',
        paper: 'var(--bg-surface)',
        amber: 'var(--accent-gold)',
        'ink-hover': 'var(--surface-deep-hover)'
      },
      boxShadow: { card: '0 2px 8px rgba(20, 32, 45, 0.045)' },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Playfair Display', 'Georgia', 'Cambria', 'serif']
      }
    }
  },
  plugins: []
};
