/**
 * PostCSS Configuration
 * 
 * Loads Tailwind CSS as a PostCSS plugin and adds Autoprefixer
 * so that vendor prefixes are automatically added for broad
 * browser compatibility.
 */

export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
