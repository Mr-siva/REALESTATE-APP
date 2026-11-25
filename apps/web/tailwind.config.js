/** Architectural Elegance design tokens (STITCH-UI/.../architectural_elegance/DESIGN.md) */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#0F2A44', deep: '#0A1C2E', ink: '#00152A', 50: '#EDF4FF', 100: '#E2EFFF', 200: '#D6E4F5' },
        gold: { DEFAULT: '#C9A24D', bright: '#D4AF37', deep: '#795905', text: '#A8802F', soft: '#FDD177', wash: '#FFF7E3' },
        surface: { DEFAULT: '#F7F9FF', low: '#EDF4FF', mid: '#E2EFFF', high: '#DBEAFB' },
        slate: { aurelia: '#6C7A89' },
        ink: { DEFAULT: '#0F1D29', soft: '#43474D' },
        emerald: { aurelia: '#10B981' },
        whatsapp: '#25D366',
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        heading: ['Outfit', 'Inter', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'label-caps': ['11px', { lineHeight: '16px', letterSpacing: '0.12em', fontWeight: '600' }],
      },
      boxShadow: {
        card: '0 12px 32px -4px rgba(15,42,68,0.05), 0 4px 12px -2px rgba(201,162,77,0.04)',
        float: '0 20px 48px -8px rgba(15,42,68,0.16)',
        wa: '0 10px 24px rgba(37,211,102,0.35)',
      },
      borderColor: { hair: 'rgba(15,42,68,0.08)' },
      maxWidth: { page: '1440px' },
    },
  },
  plugins: [],
};
