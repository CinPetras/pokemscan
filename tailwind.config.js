module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      backdropBlur: { xs: '2px' },
      boxShadow: { glass: '0 20px 40px rgba(0,0,0,.08)' }
    }
  },
  plugins: [],
}
