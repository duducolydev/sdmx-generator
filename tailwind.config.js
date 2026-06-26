/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ansd: {
          navy:  '#003087',   // deep navy — primary brand
          blue:  '#1565C0',   // medium blue — secondary
          sky:   '#5B9BD5',   // light blue — accent
          mist:  '#C8DFF0',   // very light blue — borders / dividers
          frost: '#EBF5FB',   // near-white blue — backgrounds
        },
      },
    },
  },
  plugins: [],
};
