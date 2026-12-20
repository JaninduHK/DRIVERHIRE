import { ArrowRight, Mail, Phone } from 'lucide-react';
import { Link } from '../i18n/router.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { LanguageLinks } from './LanguageSwitcher.jsx';
import logoWhite from '../assets/Logo.png';

const columns = [
  {
    title: 'travellers',
    links: [
      { label: 'browseVehicles', to: '/vehicles' },
      { label: 'featuredDrivers', to: '/drivers' },
      { label: 'reviews', to: '/reviews' },
      { label: 'driverTypes', to: '/blog/tourist-driver-vs-chauffeur-guide-vs-national-guide' },
    ],
  },
  {
    title: 'quickLinks',
    links: [
      { label: 'blog', to: '/blog' },
      { label: 'about', to: '/about' },
      { label: 'myQuoteRequests', to: '/dashboard?tab=requests' },
      { label: 'chatMessages', to: '/dashboard' },
    ],
  },
  {
    title: 'drivers',
    links: [
      { label: 'applyAsDriver', to: '/register/driver' },
      { label: 'driverGuide', to: '/driver-guide' },
      { label: 'driverTerms', to: '/driver-terms' },
      { label: 'driverPortal', to: '/portal/driver' },
    ],
  },
  {
    title: 'help',
    links: [
      { label: 'contactSupport', to: '/contact' },
      { label: 'safetyPromise', to: '/about#promises' },
      { label: 'privacyPolicy', to: '/privacy-policy' },
      { label: 'terms', to: '/terms' },
    ],
  },
];

const Footer = () => {
  const { t } = useI18n();
  const year = new Date().getFullYear();

  return (
    <footer className="bg-ink font-sans text-white">
      <div className="mx-auto max-w-[1200px] px-[clamp(18px,4vw,40px)] pb-8 pt-[clamp(44px,5vw,68px)]">
        <div className="grid grid-cols-2 gap-x-6 gap-y-9 sm:gap-x-10 lg:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))] lg:gap-y-10">
          {/* Brand column */}
          <div className="col-span-2 lg:col-span-1 lg:pr-6">
            <Link to="/" className="inline-flex items-center" aria-label={t('common.footer.homeLabel')}>
              <img src={logoWhite} alt="car with driver.lk" className="h-14 w-auto" />
            </Link>
            <p className="mt-5 max-w-[360px] text-[14px] leading-[1.65] text-white/[0.66]">
              {t('common.footer.tagline')}
            </p>
            <Link
              to="/get-quotes"
              className="mt-6 inline-flex items-center gap-2 rounded-[12px] bg-brand px-4 py-2.5 text-[13.5px] font-bold text-white transition hover:bg-brand-dark"
            >
              {t('home.hero.getQuotes')} <ArrowRight className="h-4 w-4" />
            </Link>
            {/* data-nosnippet: keeps the hotline out of other pages' Google snippets. */}
            <div data-nosnippet className="mt-6 flex flex-col gap-2.5">
              <a href="tel:+94763021483" className="group inline-flex w-fit items-center gap-2.5 text-[14px] font-bold text-white transition hover:text-[#7fd9a8]">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.07] text-[#7fd9a8] transition group-hover:bg-white/[0.12]">
                  <Phone className="h-4 w-4" />
                </span>
                +94 76 3021 483
              </a>
              <a href="mailto:hello@carwithdriver.lk" className="group inline-flex w-fit items-center gap-2.5 text-[14px] font-bold text-white transition hover:text-[#7fd9a8]">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.07] text-[#7fd9a8] transition group-hover:bg-white/[0.12]">
                  <Mail className="h-4 w-4" />
                </span>
                hello@carwithdriver.lk
              </a>
            </div>
          </div>

          {/* Link groups */}
          {columns.map((column) => (
            <nav key={column.title} aria-label={t(`common.footer.${column.title}`)}>
              <h2 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-[#7fd9a8]">
                {t(`common.footer.${column.title}`)}
              </h2>
              <ul className="m-0 mt-4 flex list-none flex-col gap-1 p-0 lg:gap-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="inline-flex min-h-[36px] items-center text-[14px] text-white/[0.72] transition hover:text-white lg:min-h-0"
                    >
                      {t(`common.footer.${link.label}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-12 flex flex-col-reverse gap-4 border-t border-white/[0.1] pt-6 md:flex-row md:items-center md:justify-between">
          <p className="m-0 text-[12.5px] text-white/45">
            © {year} Car With Driver (PVT) Ltd · PV00378014. {t('common.footer.rights')}
          </p>
          <LanguageLinks tone="dark" />
        </div>
      </div>
    </footer>
  );
};

export default Footer;
