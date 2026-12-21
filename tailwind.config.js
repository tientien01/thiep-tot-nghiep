/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./public/**/*.html', './public/assets/js/**/*.js'],
  theme: {
    extend: {
      colors: {
        linen: '#f7f2e8',
        parchment: '#f1e9da',
        sage: '#e8efe6',
        'sage-deep': '#496b55',
        forest: '#1e3529',
        terracotta: '#b86b43',
        'terracotta-dark': '#9e5834',
        gold: '#c9a25a',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
