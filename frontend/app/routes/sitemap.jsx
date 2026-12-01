import { fetchDriverDirectory } from '../../src/services/driverDirectoryApi.js';
import { fetchVehicles } from '../../src/services/vehicleCatalogApi.js';
import { SITE_URL, isDriverIndexable, isVehicleIndexable } from '../lib/seo.js';
import { LOCALES, LOCALE_INFO, isLocalizedPath, localizePath } from '../../src/i18n/locales.js';
import { CITY_PAGE_LIST } from '../../src/data/cityPages.js';

// Stable marketing/marketplace entry points.
const staticEntries = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/drivers', changefreq: 'daily', priority: '0.9' },
  { path: '/vehicles', changefreq: 'daily', priority: '0.9' },
  { path: '/live-map', changefreq: 'daily', priority: '0.8' },
  { path: '/get-quotes', changefreq: 'weekly', priority: '0.8' },
  { path: '/reviews', changefreq: 'daily', priority: '0.7' },
  { path: '/blog', changefreq: 'weekly', priority: '0.7' },
  { path: '/blog/tourist-driver-vs-chauffeur-guide-vs-national-guide', changefreq: 'monthly', priority: '0.6' },
  { path: '/blog/is-it-safe-to-hire-a-private-driver-in-sri-lanka', changefreq: 'monthly', priority: '0.6' },
  { path: '/trip-cost-calculator', changefreq: 'monthly', priority: '0.6' },
  { path: '/about', changefreq: 'monthly', priority: '0.5' },
  { path: '/contact', changefreq: 'monthly', priority: '0.5' },
  { path: '/privacy-policy', changefreq: 'yearly', priority: '0.2' },
  { path: '/terms', changefreq: 'yearly', priority: '0.2' },
];

const iso = (value) => {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : undefined;
};

// Each translated page is listed once per language, and every copy names all
// the others (hreflang), as Google recommends for multi-language sites.
const alternateLinks = (path) => [
  ...LOCALES.map(
    (code) =>
      `    <xhtml:link rel="alternate" hreflang="${LOCALE_INFO[code].htmlLang}" href="${SITE_URL}${localizePath(path, code)}"/>`
  ),
  `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}${path}"/>`,
];

// `englishOnly`: pages whose text isn't translated yet (city pages) are listed once, in English.
const urlTag = ({ path, lastmod, changefreq, priority, locale = 'en', englishOnly = false }) => {
  const translated = isLocalizedPath(path) && !englishOnly;
  const lines = [`    <loc>${SITE_URL}${translated ? localizePath(path, locale) : path}</loc>`];
  if (translated) lines.push(...alternateLinks(path));
  if (lastmod) lines.push(`    <lastmod>${lastmod}</lastmod>`);
  if (changefreq) lines.push(`    <changefreq>${changefreq}</changefreq>`);
  if (priority) lines.push(`    <priority>${priority}</priority>`);
  return `  <url>\n${lines.join('\n')}\n  </url>`;
};

// Resource route: no component, returns the XML directly.
export async function loader() {
  const [drivers, vehicles] = await Promise.all([
    fetchDriverDirectory().then((r) => r?.drivers || []).catch(() => []),
    fetchVehicles({}).then((r) => r?.vehicles || []).catch(() => []),
  ]);

  const entries = [...staticEntries];

  // City landing pages (/drivers/galle): English only for now.
  for (const city of CITY_PAGE_LIST) {
    entries.push({ path: `/drivers/${city.slug}`, changefreq: 'weekly', priority: '0.8', englishOnly: true });
  }

  for (const driver of drivers) {
    if (!driver?.id || !isDriverIndexable(driver)) continue;
    entries.push({
      path: `/drivers/${driver.id}`,
      lastmod: iso(driver.updatedAt || driver.joinedAt),
      changefreq: 'weekly',
      priority: '0.8',
    });
  }
  for (const vehicle of vehicles) {
    if (!vehicle?.id || !isVehicleIndexable(vehicle)) continue;
    entries.push({
      path: `/vehicles/${vehicle.id}`,
      lastmod: iso(vehicle.updatedAt || vehicle.createdAt),
      changefreq: 'weekly',
      priority: '0.7',
    });
  }

  // One <urlset> holds up to 50,000 URLs — beyond current and foreseeable scale. If the
  // catalogue ever approaches that, split this into a sitemap index of paginated sitemaps.
  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    entries
      .flatMap((entry) => (isLocalizedPath(entry.path) && !entry.englishOnly ? LOCALES.map((locale) => ({ ...entry, locale })) : [entry]))
      .map(urlTag)
      .join('\n') +
    `\n</urlset>\n`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
