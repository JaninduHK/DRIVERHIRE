// Traveller app palette (matches tailwind.config.js). Used where raw values are
// needed: icons, gradients, native props.
export const colors = {
  brand: '#10a35a',
  btn: '#0a8045',
  deep: '#0a7c43',
  brandInk: '#075f33',
  bright: '#2ecc71',
  tint: '#dff3e7',
  wash: '#e6f4ec',
  ink: '#0f1f2d',
  inkSoft: '#3d4b58',
  muted: '#4f5f6d',
  mutedSoft: '#7a8894',
  canvas: '#f6f8f7',
  chip: '#f1f5f3',
  hairline: '#e9eeec',
  line: '#d3dcdf',
  star: '#f5b042',
  danger: '#c62a47',
  crimson: '#a31d38',
  white: '#ffffff',
  placeholder: '#64727e',
  // Kept for components copied from the driver app.
  brandTint: '#dff3e7',
} as const;

// Header: linear-gradient(180deg, #0a6b3a, #0b8447)
export const headerGradient = ['#0a6b3a', '#0b8447'] as const;
