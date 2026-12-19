// Driver app version rules (Setting appVersions), per platform.
const PLATFORMS = ['android', 'ios'];
const VERSION = /^\d{1,4}(\.\d{1,4}){0,2}$/;

const clean = (value) => (typeof value === 'string' && VERSION.test(value.trim()) ? value.trim() : '');

/** -1, 0 or 1. Missing parts count as 0, so 1.1 equals 1.1.0. */
export const compareVersions = (a, b) => {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    const diff = (x[i] || 0) - (y[i] || 0);
    if (diff) return Math.sign(diff);
  }
  return 0;
};

export const normalizeAppVersions = (value) =>
  Object.fromEntries(PLATFORMS.map((p) => [p, { min: clean(value?.[p]?.min), latest: clean(value?.[p]?.latest) }]));

/** Why these settings can't be saved, or null. */
export const appVersionsProblem = (value) => {
  for (const platform of PLATFORMS) {
    const name = platform === 'ios' ? 'iPhone' : 'Android';
    const { min = '', latest = '' } = value?.[platform] || {};
    if ([min, latest].some((v) => v && !clean(v))) return `${name}: write versions like 1.1.0.`;
    // Requiring a version that isn't the latest released one would lock every driver out.
    if (min && !latest) return `${name}: enter the latest version before requiring one.`;
    if (min && compareVersions(clean(min), clean(latest)) > 0) return `${name}: the required version can't be newer than the latest version.`;
  }
  return null;
};
