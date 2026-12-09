import { redirect, useLoaderData, useLocation } from 'react-router';
import { fetchDriverDirectory, fetchDriverProfile, fetchDriverReviews } from '../../src/services/driverDirectoryApi.js';
import { CITY_PAGE_LIST, getCityPage } from '../../src/data/cityPages.js';
import { driverTownSlug } from '../../src/constants/locations.js';
import { getLocaleFromPath, localizePath } from '../../src/i18n/locales.js';
import DriverDetails from '../../src/pages/DriverDetails.jsx';
import CityDriversPage from '../../src/pages/CityDriversPage.jsx';
import { SITE_URL, buildMeta, isDriverIndexable, metaLocale } from '../lib/seo.js';

const emptyMeta = { total: 0, averageRating: null, counts: [0, 0, 0, 0, 0] };

// /drivers/galle: a city page, not a driver profile (driver ids are 24-character hex).
async function loadCityPage(city) {
  let drivers = [];
  try {
    drivers = (await fetchDriverDirectory())?.drivers || [];
  } catch {
    // Render the page without drivers rather than failing; the text still stands.
  }
  const byReviews = (a, b) => (b.reviewCount || 0) - (a.reviewCount || 0);
  const inCity = [];
  const nearby = [];
  const available = []; // chose this area under "Also available in"
  const rest = [];
  const towns = city.towns || [city.slug];
  for (const driver of drivers) {
    const town = driverTownSlug(driver);
    if (towns.includes(town)) inCity.push(driver);
    else if (city.nearby.includes(town)) nearby.push(driver);
    else if ((driver.serviceAreas || []).includes(city.slug)) available.push(driver);
    else rest.push(driver);
  }
  const based = [...inCity.sort(byReviews), ...nearby.sort(byReviews)];
  const rates = based.map((d) => Number(d.averagePricePerDay)).filter((n) => Number.isFinite(n) && n > 0);
  return {
    city,
    // Links to the other city pages, for "drivers in other areas".
    otherCities: CITY_PAGE_LIST.filter((page) => page.slug !== city.slug).map((page) => ({ slug: page.slug, name: page.areaName || page.name })),
    based,
    available: available.sort(byReviews),
    others: rest.sort(byReviews).slice(0, 6),
    stats: {
      basedCount: based.length,
      minRate: rates.length ? Math.round(Math.min(...rates)) : null,
      reviewCount: based.reduce((sum, d) => sum + (d.reviewCount || 0), 0),
    },
  };
}

export async function loader({ params, request }) {
  const { id } = params;

  const cityMatch = getCityPage(id);
  if (cityMatch?.redirectTo) {
    // /drivers/airport -> /drivers/negombo (keeping the language prefix).
    const locale = getLocaleFromPath(new URL(request.url).pathname);
    throw redirect(localizePath(`/drivers/${cityMatch.redirectTo}`, locale), 301);
  }
  if (cityMatch) return loadCityPage(cityMatch.page);

  let profile;
  try {
    profile = await fetchDriverProfile(id);
  } catch {
    // Missing / unapproved / deleted driver -> real 404 (not a soft 200).
    throw new Response('Not Found', { status: 404 });
  }
  if (!profile?.driver) {
    throw new Response('Not Found', { status: 404 });
  }

  // The same reviews the page shows (all of the driver's approved reviews, including
  // vehicles no longer listed), server-side so the text lands in the crawlable HTML.
  const vehicles = Array.isArray(profile.vehicles) ? profile.vehicles : [];
  let reviewData = null;
  try {
    reviewData = await fetchDriverReviews(id);
  } catch {
    /* reviews are best-effort; the page fetches them again in the browser */
  }
  const aggregated = Array.isArray(reviewData?.reviews) ? reviewData.reviews : [];
  const total = aggregated.length;

  return {
    driver: profile.driver,
    vehicles,
    // null (not []) when the fetch failed, so the page loads them in the browser.
    reviews: reviewData ? aggregated : null,
    reviewMeta: total && reviewData?.meta ? reviewData.meta : emptyMeta,
  };
}

export function meta({ data, location }) {
  const { locale, t } = metaLocale(location);
  if (data?.city) {
    // City pages are English only for now: the translated paths stay out of the index.
    return buildMeta({
      title: data.city.seoTitle,
      description: data.city.metaDescription,
      path: `/drivers/${data.city.slug}`,
      locale,
      alternates: false,
      noindex: getLocaleFromPath(location.pathname) !== 'en',
    });
  }
  const driver = data?.driver;
  if (!driver) {
    return buildMeta({
      title: t('meta.driver.notFoundTitle'),
      description: t('meta.driver.notFoundDescription'),
      path: '/drivers',
      noindex: true,
      locale,
    });
  }
  const bits = [];
  if (driver.experienceYears) bits.push(t('meta.driver.experience', { count: Math.round(driver.experienceYears) }));
  if (driver.reviewCount) bits.push(t('meta.driver.reviews', { count: driver.reviewCount }));
  // "From" means the cheapest vehicle, not the average across the driver's vehicles.
  const prices = (Array.isArray(data.vehicles) ? data.vehicles : [])
    .map((vehicle) => Number(vehicle?.pricePerDay))
    .filter((price) => Number.isFinite(price) && price > 0);
  if (prices.length) bits.push(t('meta.driver.fromPrice', { price: Math.round(Math.min(...prices)) }));
  // "SLTDA-licensed" only for a driver whose licence an admin has approved
  // (the profile API sends licenseType only then).
  const intro = driver.licenseType
    ? t('meta.driver.introLicensed', { name: driver.name })
    : t('meta.driver.intro', { name: driver.name });
  // Punctuation and spacing come from the language (Japanese uses 。 and no spaces).
  const gap = t('meta.driver.gap');
  const list = bits.length ? `${gap}${bits.join(t('meta.driver.separator'))}${t('meta.driver.listEnd')}` : '';
  const description = `${intro}${list}${gap}${t('meta.driver.bookDirect')}`;
  const indexable = isDriverIndexable(driver, data.vehicles);
  const tags = buildMeta({
    title: t('meta.driver.title', { name: driver.name }),
    description,
    locale,
    path: `/drivers/${driver.id}`,
    image: driver.profilePhoto,
    type: 'profile',
    // Thin profiles stay out of the index until they list a vehicle and have a bio/reviews.
    noindex: !indexable,
  });
  // The structured data is rendered in the page body (DriverOrCityPage), not here:
  // head tags are rebuilt in the browser, and Google's renderer kept both copies,
  // which reads as one driver with two ratings ("multiple aggregate ratings").
  return tags;
}

/**
 * schema.org data for a driver profile, so search results can show the driver's
 * star rating, review count and starting price. The reviews are travellers'
 * reviews OF the driver, collected on this marketplace, and every one used here
 * is also visible on the page. The driver's phone number is never included.
 */
const plainText = (value, max) => {
  const text = String(value || '').split(/\s+/).join(' ').trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

const driverStructuredData = ({ driver, data, url }) => {
  const prices = (Array.isArray(data.vehicles) ? data.vehicles : [])
    .map((vehicle) => Number(vehicle?.pricePerDay))
    .filter((price) => Number.isFinite(price) && price > 0);
  const reviews = Array.isArray(data.reviews) ? data.reviews : [];
  const count = data.reviewMeta?.total || driver.reviewCount || 0;
  const average = data.reviewMeta?.averageRating || driver.reviewScore || null;
  const town = typeof driver.location === 'string' ? driver.location : driver.location?.label || driver.address || '';
  const image = driver.profilePhoto || driver.coverPhoto || undefined;

  const business = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${url}#driver`,
    name: driver.name,
    url,
    ...(image ? { image } : {}),
    ...(driver.description ? { description: plainText(driver.description, 300) } : {}),
    ...(prices.length ? { priceRange: `From US$${Math.round(Math.min(...prices))}/day` } : {}),
    address: { '@type': 'PostalAddress', ...(town ? { addressLocality: town } : {}), addressCountry: 'LK' },
    areaServed: { '@type': 'Country', name: 'Sri Lanka' },
  };
  if (count > 0 && average) {
    business.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(average).toFixed(1),
      reviewCount: count,
      bestRating: 5,
      worstRating: 1,
    };
    business.review = reviews.slice(0, 5).map((review) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: plainText(review.travelerName || 'Traveller', 80) },
      reviewRating: { '@type': 'Rating', ratingValue: Number(review.rating) || 5, bestRating: 5, worstRating: 1 },
      ...(review.title ? { name: plainText(review.title, 120) } : {}),
      reviewBody: plainText(review.comment, 500),
      ...(review.reviewDate || review.publishedAt ? { datePublished: String(review.reviewDate || review.publishedAt).slice(0, 10) } : {}),
    }));
  }

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Car with Driver LK', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Drivers', item: `${SITE_URL}/drivers` },
      { '@type': 'ListItem', position: 3, name: driver.name, item: url },
    ],
  };
  return [business, breadcrumb];
};

export default function DriverOrCityPage() {
  const data = useLoaderData();
  const location = useLocation();
  if (data?.city) return <CityDriversPage />;
  const driver = data?.driver;
  // Structured data once, in the body, only for profiles Google may index.
  const schemas = driver && isDriverIndexable(driver, data.vehicles)
    ? driverStructuredData({
        driver,
        data,
        url: `${SITE_URL}${localizePath(`/drivers/${driver.id}`, getLocaleFromPath(location.pathname))}`,
      })
    : [];
  return (
    <>
      {schemas.map((schema, index) => (
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}
      <DriverDetails />
    </>
  );
}
