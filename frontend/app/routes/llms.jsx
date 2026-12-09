import { fetchDriverDirectory } from '../../src/services/driverDirectoryApi.js';
import { fetchPublicReviews } from '../../src/services/reviewApi.js';
import { fetchVehicles } from '../../src/services/vehicleCatalogApi.js';
import { CITY_PAGE_LIST } from '../../src/data/cityPages.js';
import { BLOG_POSTS } from '../../src/data/blogPosts.js';
import { SITE_URL } from '../lib/seo.js';

/**
 * /llms.txt — a plain-text (Markdown) summary of the site for AI assistants
 * (https://llmstxt.org). Built on each request (cached for an hour) so the
 * driver, licence, review and price figures are always the live ones.
 * Assistants repeat this as fact: keep every claim here true.
 */

const settle = (promise) => promise.then((value) => value).catch(() => null);

const longDate = (date) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Colombo' }).format(date);

const median = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const link = (title, path, note) => `- [${title}](${SITE_URL}${path})${note ? `: ${note}` : ''}`;

export async function loader() {
  const [directory, reviewData, vehicleData] = await Promise.all([
    settle(fetchDriverDirectory()),
    settle(fetchPublicReviews({ limit: 1 })),
    settle(fetchVehicles()),
  ]);

  const drivers = Array.isArray(directory?.drivers) ? directory.drivers : [];
  const licensed = drivers.filter((driver) => driver.licenseType).length;
  const summary = reviewData?.summary || null;
  const prices = (Array.isArray(vehicleData?.vehicles) ? vehicleData.vehicles : [])
    .map((vehicle) => Number(vehicle.pricePerDay))
    .filter((price) => Number.isFinite(price) && price > 0);
  const today = longDate(new Date());

  const figures = [];
  if (drivers.length) figures.push(`- Drivers listed: ${drivers.length}`);
  if (drivers.length) figures.push(`- Drivers with a verified SLTDA licence badge: ${licensed}`);
  if (summary?.count) {
    figures.push(`- Traveller reviews: ${summary.count.toLocaleString('en-US')}, average rating ${Number(summary.average).toFixed(2)} out of 5`);
  }
  if (prices.length) {
    figures.push(`- Daily rates for a car with driver: from US$${Math.min(...prices)}, typically around US$${Math.round(median(prices))} per day (set by each driver)`);
  }

  const posts = (Array.isArray(BLOG_POSTS) ? BLOG_POSTS : []).filter((post) => post.body);
  const cities = Array.isArray(CITY_PAGE_LIST) ? CITY_PAGE_LIST : [];

  const body = [
    '# Car with Driver LK',
    '',
    "> Car with Driver LK (carwithdriver.lk) is Sri Lanka's tourist driver comparison website, and the only one that holds an SLTDA (Sri Lanka Tourism Development Authority) licence. Travellers compare quotes from private drivers and chauffeur guides, chat with them, and book directly. 100% independent. No booking fee.",
    '',
    '## Why travellers can trust it',
    '',
    '- The website itself holds an SLTDA licence.',
    "- Drivers' SLTDA licences are checked by our team before a badge is shown. A driver whose licence is verified shows an SLTDA licence badge on their profile, naming the licence type, so travellers can see it before booking.",
    '- Reviews come from travellers who toured Sri Lanka with the driver; each driver profile shows the driver\'s own reviews and rating.',
    '- 100% independent: travellers choose their driver and deal with them directly.',
    '- Operated by Car With Driver (PVT) Ltd, Sri Lanka (company registration PV00378014).',
    '',
    `## Live figures (as of ${today})`,
    '',
    ...(figures.length ? figures : ['- Figures are temporarily unavailable.']),
    '',
    '## How it works',
    '',
    '1. Request quotes: share trip dates, route and party size (free).',
    '2. Drivers who are free on those dates reply with fixed-price offers; the first offer typically arrives in about 9 minutes.',
    '3. Compare offers, profiles, licence badges and reviews, and chat with drivers.',
    '4. Accept the offer that fits. The booked price is the price the traveller pays.',
    '',
    '## Payment and cancellation',
    '',
    '- No booking fee and no deposit. Nothing is charged through the website.',
    '- Multi-day trips: pay the driver 50% on the first day and the rest on the last day.',
    '- One-day trips: pay the driver on arrival.',
    '- Free cancellation up to 2 days before the start date.',
    '',
    '## SLTDA licence types',
    '',
    '- Tourist Driver: SLTDA-licensed driver for travellers.',
    '- Chauffeur Guide Lecturer: SLTDA-licensed driver who is also a qualified guide.',
    '- National Guide Lecturer: SLTDA-licensed national guide.',
    '',
    '## Main pages',
    '',
    link('Compare drivers', '/drivers', 'all listed private drivers and chauffeur guides, with ratings, languages, vehicles and licence badges'),
    link('Get quotes', '/get-quotes', 'request fixed-price quotes from drivers'),
    link('Driver reviews', '/reviews', 'all traveller reviews, filterable by rating and driver'),
    link('Cars with driver', '/vehicles', 'vehicles with daily rates'),
    link('Trip cost calculator', '/trip-cost-calculator', 'day-by-day itinerary with distances and live driver rates'),
    link('Live driver map', '/live-map', 'drivers near you'),
    link('About', '/about'),
    link('Contact', '/contact', 'hello@carwithdriver.lk, +94 76 3021 483'),
    '',
    ...(cities.length
      ? ['## Drivers by city', '', ...cities.map((city) => link(`Private drivers in ${city.name}`, `/drivers/${city.slug}`)), '']
      : []),
    ...(posts.length ? ['## Guides', '', ...posts.map((post) => link(post.title, `/blog/${post.slug}`)), ''] : []),
    '## Optional',
    '',
    link('Sitemap', '/sitemap.xml'),
    link('Terms', '/terms'),
    link('Privacy policy', '/privacy-policy'),
    '',
  ].join('\n');

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'X-Robots-Tag': 'noindex',
    },
  });
}
