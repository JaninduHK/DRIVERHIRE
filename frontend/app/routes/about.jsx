import { fetchDriverDirectory } from '../../src/services/driverDirectoryApi.js';
import { fetchLatestReviews } from '../../src/services/reviewApi.js';
import { buildMeta, metaLocale } from '../lib/seo.js';

const roundDown = (value, step) => (value >= step ? Math.floor(value / step) * step : value);

// Runs on the server so the figures, driver links and reviews are in the HTML
// Google reads. Only the few fields the page shows are sent to the browser.
export async function loader() {
  const [drivers, reviews] = await Promise.all([
    fetchDriverDirectory()
      .then((r) => (Array.isArray(r?.drivers) ? r.drivers : []))
      .catch(() => []),
    fetchLatestReviews(3, 5)
      .then((r) => (Array.isArray(r?.reviews) ? r.reviews : []))
      .catch(() => []),
  ]);

  const scored = drivers.filter((d) => Number.isFinite(d.reviewScore) && d.reviewCount > 0);
  const reviewCount = scored.reduce((sum, d) => sum + d.reviewCount, 0);
  const rating = reviewCount ? scored.reduce((sum, d) => sum + d.reviewScore * d.reviewCount, 0) / reviewCount : 0;

  return {
    stats: drivers.length
      ? {
          drivers: roundDown(drivers.length, 5),
          reviews: roundDown(reviewCount, 100),
          rating: rating ? (Math.floor(rating * 10) / 10).toFixed(1) : null,
        }
      : null,
    // Admin's handpicked drivers first, then the directory order.
    drivers: [
      ...drivers.filter((d) => d.featured).sort((a, b) => (a.featuredOrder ?? 0) - (b.featuredOrder ?? 0)),
      ...drivers.filter((d) => !d.featured),
    ]
      .filter((d) => d.profilePhoto)
      .slice(0, 5)
      .map((d) => ({ id: d.id, name: d.name, photo: d.profilePhoto })),
    reviews: reviews.slice(0, 3).map((r) => ({
      id: r.id,
      name: r.travelerName || '',
      rating: Number(r.rating) || 5,
      text: String(r.comment || r.title || '').replace(/\s+/g, ' ').trim(),
      driver: r.vehicle?.driver?.id ? { id: r.vehicle.driver.id, name: r.vehicle.driver.name } : null,
    })),
  };
}

export function meta({ location }) {
  const { locale, t } = metaLocale(location);
  return buildMeta({
    title: t('meta.about.title'),
    description: t('meta.about.description'),
    path: '/about',
    locale,
  });
}

export { default } from '../../src/pages/AboutPage.jsx';
