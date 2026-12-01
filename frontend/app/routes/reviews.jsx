import { fetchPublicReviews } from '../../src/services/reviewApi.js';
import { buildMeta, metaLocale } from '../lib/seo.js';

export const REVIEWS_PAGE_SIZE = 12;

// Filters live in the URL so every view can be linked and the first page is in
// the server HTML for crawlers. Only the plain /reviews page is indexed;
// filtered and later pages are noindex,follow so their links are still crawled.
export const readReviewFilters = (url) => {
  const params = new URL(url).searchParams;
  const rating = Number.parseInt(params.get('rating'), 10);
  const page = Number.parseInt(params.get('page'), 10);
  return {
    rating: rating >= 1 && rating <= 5 ? rating : '',
    photos: params.get('photos') === '1',
    driver: /^[a-f0-9]{24}$/i.test(params.get('driver') || '') ? params.get('driver') : '',
    sort: ['oldest', 'highest', 'lowest'].includes(params.get('sort')) ? params.get('sort') : 'newest',
    page: page > 1 ? Math.min(page, 500) : 1,
  };
};

export async function loader({ request }) {
  const filters = readReviewFilters(request.url);
  try {
    // A deep link to page N shows pages 1..N together, like "Load more" would.
    const data = await fetchPublicReviews({
      ...filters,
      photos: filters.photos ? 1 : '',
      sort: filters.sort === 'newest' ? '' : filters.sort,
      page: 1,
      limit: Math.min(REVIEWS_PAGE_SIZE * filters.page, 60),
    });
    return { filters, data: { ...data, page: filters.page, limit: REVIEWS_PAGE_SIZE } };
  } catch {
    return { filters, data: null };
  }
}

export function meta({ location, data }) {
  const { locale, t } = metaLocale(location);
  const filtered = new URLSearchParams(location?.search || '').toString() !== '';
  const count = data?.data?.summary?.count || 0;
  return buildMeta({
    title: t('meta.reviews.title'),
    description: t('meta.reviews.description', { count: count >= 100 ? `${Math.floor(count / 100) * 100}+` : String(count || '') }),
    path: '/reviews',
    locale,
    noindex: filtered,
  });
}

export { default } from '../../src/pages/ReviewsPage.jsx';
