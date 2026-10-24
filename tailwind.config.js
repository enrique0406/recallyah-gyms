/** @type {import('tailwindcss').Config} */
// Tokens mapeados a variables CSS (ver src/index.css): grises neutros + un acento.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        sunk: 'var(--sunk)',
        line: 'var(--line)',
        ink: 'var(--ink)',
        'ink-2': 'var(--ink-2)',
        'ink-3': 'var(--ink-3)',
        accent: 'var(--accent)',
        'accent-soft': 'var(--accent-soft)',
        ok: 'var(--ok)',
        'ok-soft': 'var(--ok-soft)',
        soon: 'var(--soon)',
        'soon-soft': 'var(--soon-soft)',
        late: 'var(--late)',
        'late-soft': 'var(--late-soft)',
      },
      fontFamily: {
        sans: ['"Inter Variable"', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'],
      },
      maxWidth: { content: '1180px' },
    },
  },
  plugins: [],
}
