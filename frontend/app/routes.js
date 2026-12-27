import { index, route } from '@react-router/dev/routes';

// Translated public pages are served again under each language prefix
// (/de/vehicles, /ja/get-quotes). English keeps the plain paths. Keep this list
// in step with LOCALIZED_PATTERNS in src/i18n/locales.js.
const TRANSLATED_LOCALES = ['de', 'fr', 'it', 'ru', 'ja'];
const translatedPages = [
  ['', 'routes/home.jsx'],
  ['vehicles', 'routes/vehicles.jsx'],
  ['vehicles/:vehicleId', 'routes/vehicles.$vehicleId.jsx'],
  ['drivers', 'routes/drivers.jsx'],
  ['drivers/:id', 'routes/drivers.$id.jsx'],
  ['live-map', 'routes/live-map.jsx'],
  ['about', 'routes/about.jsx'],
  ['get-quotes', 'routes/get-quotes.jsx'],
  ['blog', 'routes/blog.jsx'],
  ['reviews', 'routes/reviews.jsx'],
  ['blog/:slug', 'routes/blog.$slug.jsx'],
  ['contact', 'routes/contact.jsx'],
  ['trip-cost-calculator', 'routes/trip-cost-calculator.jsx'],
  ['privacy-policy', 'routes/privacy-policy.jsx'],
  ['terms', 'routes/terms.jsx'],
  // Traveller pages behind sign-in (and the links in traveller emails). Not in
  // the sitemap and noindex, but they keep the traveller in their language.
  ['dashboard', 'routes/dashboard.jsx'],
  ['checkout/:vehicleId', 'routes/checkout.$vehicleId.jsx'],
  ['offer/:token', 'routes/offer.$token.jsx'],
  ['review/:token', 'routes/review.$token.jsx'],
];
const localizedRoutes = TRANSLATED_LOCALES.flatMap((locale) =>
  translatedPages.map(([path, file]) =>
    route(path ? `${locale}/${path}` : locale, file, { id: `${locale}:${path || 'home'}` })
  )
);

/**
 * Route table — mirrors the old <Routes> in src/App.jsx.
 * Public marketplace/marketing routes are server-rendered (real HTML for crawlers).
 * Auth, dashboard, checkout and briefs routes render client-only (see routes/*.jsx),
 * keeping logged-in behaviour identical to before.
 */
export default [
  index('routes/home.jsx'),

  // Auth (client-only, noindex)
  // /login is driver/admin only; traveller sign-in/sign-up goes straight to
  // Asgardeo's hosted login (SSO_LOGIN_URL in authToken.js) — there's no
  // local landing page for it. /auth/callback is where Asgardeo redirects back.
  route('login', 'routes/login.jsx'),
  route('register', 'routes/register.jsx'), // kept as a redirect so old links don't 404
  route('register/driver', 'routes/register.driver.jsx'),
  route('auth/callback', 'routes/auth.callback.jsx'),
  route('forgot-password', 'routes/forgot-password.jsx'),
  route('reset-password', 'routes/reset-password.jsx'),
  route('verify-email', 'routes/verify-email.jsx'),
  // Opened from the post-trip email; token in the URL, no sign-in required.
  route('review/:token', 'routes/review.$token.jsx'),
  // Opened from the new-offer email; token in the URL, no sign-in required.
  route('offer/:token', 'routes/offer.$token.jsx'),

  // Dashboards / transactional (client-only, noindex)
  route('dashboard', 'routes/dashboard.jsx'),
  route('portal/driver', 'routes/portal.driver.jsx'),
  route('portal/driver/messages', 'routes/portal.driver.messages.jsx'),
  route('admin', 'routes/admin.jsx'),
  route('admin/bookings/:bookingId', 'routes/admin.bookings.$bookingId.jsx'),
  route('admin/briefs/:briefId', 'routes/admin.briefs.$briefId.jsx'),
  route('admin/drivers/:driverId', 'routes/admin.drivers.$driverId.jsx'),
  route('admin/vehicles/:vehicleId', 'routes/admin.vehicles.$vehicleId.jsx'),
  route('briefs', 'routes/briefs.jsx'),
  route('checkout/:vehicleId', 'routes/checkout.$vehicleId.jsx'),

  // Public marketplace (server-rendered)
  route('vehicles', 'routes/vehicles.jsx'),
  route('vehicles/:vehicleId', 'routes/vehicles.$vehicleId.jsx'),
  route('drivers', 'routes/drivers.jsx'),
  route('drivers/:id', 'routes/drivers.$id.jsx'),
  route('live-map', 'routes/live-map.jsx'),

  // Public marketing (server-rendered)
  route('reviews', 'routes/reviews.jsx'),
  route('about', 'routes/about.jsx'),
  // Server-rendered and indexable: the quote form sits inside a real content page.
  route('get-quotes', 'routes/get-quotes.jsx'),
  route('blog', 'routes/blog.jsx'),
  route('blog/:slug', 'routes/blog.$slug.jsx'),
  route('driver-guide', 'routes/driver-guide.jsx'),
  route('driver-terms', 'routes/driver-terms.jsx'),
  route('contact', 'routes/contact.jsx'),
  route('trip-cost-calculator', 'routes/trip-cost-calculator.jsx'),
  route('privacy-policy', 'routes/privacy-policy.jsx'),
  route('terms', 'routes/terms.jsx'),
  // Linked from the Play Store listing (English only).
  route('delete-account', 'routes/delete-account.jsx'),

  ...localizedRoutes,

  // DB-driven sitemap (resource route, returns XML)
  route('sitemap.xml', 'routes/sitemap.jsx'),
  // Live plain-text summary for AI assistants (llmstxt.org)
  route('llms.txt', 'routes/llms.jsx'),

  // Real 404 for anything else
  route('*', 'routes/$.jsx'),
];
