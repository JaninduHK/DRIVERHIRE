/** @type {import('tailwindcss').Config} */
// carwithdriver.lk traveller app — tokens mirror frontend/tailwind.config.js
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      // Google-fonts load each weight as its own family, so use non-weight key
      // names (body/med/semi/heavy/xheavy) to avoid colliding with Tailwind's
      // font-weight utilities. Apply one on every <Text>.
      fontFamily: {
        sans: ['PlusJakartaSans_400Regular'],
        body: ['PlusJakartaSans_400Regular'],
        med: ['PlusJakartaSans_500Medium'],
        semi: ['PlusJakartaSans_600SemiBold'],
        heavy: ['PlusJakartaSans_700Bold'],
        xheavy: ['PlusJakartaSans_800ExtraBold'],
      },
      colors: {
        // Traveller app design (Claude Design, Dec 2026). Buttons use the
        // deeper greens so white text passes contrast.
        brand: {
          DEFAULT: '#10a35a',
          btn: '#0a8045',
          press: '#086a39',
          deep: '#0a7c43',
          dark: '#0a7c43',
          ink: '#075f33',
          bright: '#2ecc71',
          tint: '#dff3e7',
          wash: '#e6f4ec',
          soft: '#f1faf5',
        },
        ink: {
          DEFAULT: '#0f1f2d',
          soft: '#3d4b58',
          mid: '#2c3b48',
        },
        muted: {
          DEFAULT: '#4f5f6d',
          soft: '#7a8894',
          pale: '#c3ced7',
        },
        canvas: '#f6f8f7',
        chip: '#f1f5f3',
        hairline: '#e9eeec',
        line: '#d3dcdf',
        star: '#f5b042',
        danger: '#c62a47',
        crimson: '#a31d38',
        warn: '#7a4a06',
        'warn-tint': '#fdeecf',
      },
    },
  },
  plugins: [],
};
