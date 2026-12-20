import { ArrowRight, Check, Globe2, MessageCircle, Plus, ShieldCheck, Star } from 'lucide-react';
import { useLoaderData } from 'react-router';
import { Link } from '../i18n/router.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { localizePath } from '../i18n/locales.js';

const SITE_URL = 'https://carwithdriver.lk';
const COMPANY = { name: 'Car With Driver (PVT) Ltd', number: 'PV00378014', phone: '+94 76 3021 483', email: 'hello@carwithdriver.lk' };

const WRAP = 'mx-auto max-w-[1200px] px-[clamp(18px,4vw,40px)]';
const SECTION = `${WRAP} py-[clamp(44px,5vw,78px)]`;
const H2 = 'mt-3 text-[clamp(25px,3vw,36px)] font-extrabold leading-[1.15] tracking-[-.02em]';

const PILLARS = [
  { key: 'expertise', icon: Globe2 },
  { key: 'matching', icon: ShieldCheck },
  { key: 'support', icon: MessageCircle },
];
const FAQS = ['what', 'aim', 'otherSites', 'based', 'money', 'help'];

const Eyebrow = ({ children, className = 'text-brand' }) => (
  <p className={`text-[12.5px] font-extrabold uppercase tracking-[.1em] ${className}`}>{children}</p>
);

// Small square version of a profile photo (Cloudinary resizes it).
const thumb = (url) => url.replace('/image/upload/', '/image/upload/c_fill,g_face,w_128,h_128,q_auto,f_auto/');

const AboutPage = () => {
  const { t, locale } = useI18n();
  const { stats, drivers = [], reviews = [] } = useLoaderData() || {};
  const pageUrl = `${SITE_URL}${localizePath('/about', locale)}`;

  const facts = [
    stats && { label: t('about.facts.drivers'), value: `${stats.drivers}+` },
    stats && { label: t('about.facts.reviews'), value: `${stats.reviews.toLocaleString('en-US')}+` },
    stats?.rating && { label: t('about.facts.rating'), value: `${stats.rating} / 5` },
    { label: t('about.facts.fee'), value: '$0' },
  ].filter(Boolean);

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: t('about.hero.title'),
      description: t('meta.about.description'),
      url: pageUrl,
      inLanguage: locale,
      mainEntity: {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'Car with Driver LK',
        legalName: COMPANY.name,
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/email-logo.png`,
        email: COMPANY.email,
        telephone: '+94763021483',
        identifier: COMPANY.number,
        address: { '@type': 'PostalAddress', addressCountry: 'LK' },
        areaServed: { '@type': 'Country', name: 'Sri Lanka' },
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Car with Driver LK', item: `${SITE_URL}${localizePath('/', locale)}` },
        { '@type': 'ListItem', position: 2, name: t('about.hero.badge'), item: pageUrl },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQS.map((key) => ({
        '@type': 'Question',
        name: t(`about.faq.${key}.q`),
        acceptedAnswer: { '@type': 'Answer', text: t(`about.faq.${key}.a`) },
      })),
    },
  ];

  return (
    <div className="bg-white font-sans text-ink">
      {schemas.map((schema) => (
        <script
          key={schema['@type']}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
        />
      ))}

      {/* Hero */}
      <section className="border-b border-[#eef2f0] bg-gradient-to-b from-[#f1f9f4] to-white">
        <div className={`${WRAP} grid items-center gap-[clamp(28px,4vw,64px)] pb-[clamp(36px,5vw,68px)] pt-[clamp(34px,5vw,72px)] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]`}>
          <div>
            <Eyebrow>{t('about.hero.badge')}</Eyebrow>
            <h1 className="mt-3 text-[clamp(31px,4.4vw,50px)] font-extrabold leading-[1.08] tracking-[-.03em] [overflow-wrap:anywhere]">
              {t('about.hero.title')}
            </h1>
            <p className="mt-4 max-w-[620px] text-[clamp(15.5px,1.4vw,18px)] leading-[1.6] text-muted">{t('about.hero.lead')}</p>
            <div className="mt-[26px] flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link to="/get-quotes" className="inline-flex items-center justify-center gap-2.5 rounded-[13px] bg-brand px-6 py-[15px] text-[15.5px] font-bold text-white transition hover:bg-brand-dark">
                {t('home.hero.getQuotes')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/drivers" className="inline-flex items-center justify-center rounded-[13px] border-[1.5px] border-[#dde4e1] bg-white px-6 py-[15px] text-[15.5px] font-bold text-ink transition hover:border-brand">
                {t('home.drivers.cta')}
              </Link>
            </div>
          </div>

          <div className="rounded-[24px] border border-[#e5ebe8] bg-white p-[clamp(20px,2.4vw,30px)] shadow-[0_28px_60px_-32px_rgba(15,31,45,.28)]">
            {drivers.length ? (
              <ul className="mb-5 flex justify-between gap-2 border-b border-[#f0f3f2] pb-5">
                {drivers.map((driver) => (
                  <li key={driver.id}>
                    <Link to={`/drivers/${driver.id}`} className="block rounded-full ring-brand transition hover:ring-2">
                      <img src={thumb(driver.photo)} alt={driver.name} width="64" height="64" className="h-[clamp(48px,5vw,64px)] w-[clamp(48px,5vw,64px)] rounded-full bg-[#e9f8ef] object-cover" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
              {facts.map((fact) => (
                <div key={fact.label} className="flex flex-col-reverse justify-end">
                  <dt className="mt-1 text-[13px] font-semibold leading-[1.35] text-muted">{fact.label}</dt>
                  <dd className="text-[clamp(24px,2.6vw,31px)] font-extrabold leading-none tracking-[-.02em]">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Why + what makes it different */}
      <section className={SECTION}>
        <div className="grid gap-x-[clamp(24px,4vw,64px)] gap-y-4 lg:grid-cols-2">
          <div>
            <Eyebrow>{t('about.why.eyebrow')}</Eyebrow>
            <h2 className={H2}>{t('about.why.title')}</h2>
          </div>
          <p className="text-[16.5px] leading-[1.7] text-ink-soft lg:pt-7">{t('about.why.body')}</p>
        </div>
      </section>

      <section className="border-y border-[#eef2f0] bg-[#f6f8f7]">
        <div className={SECTION}>
          <div className="max-w-[660px]">
            <Eyebrow>{t('about.pillars.eyebrow')}</Eyebrow>
            <h2 className={H2}>{t('about.pillars.title')}</h2>
            <p className="mt-3 text-[15.5px] leading-[1.6] text-muted">{t('about.pillars.lead')}</p>
          </div>
          <div className="mt-9 grid gap-[clamp(24px,3vw,44px)] md:grid-cols-3">
            {PILLARS.map((pillar) => (
              <div key={pillar.key} className="border-t-2 border-brand pt-5">
                <pillar.icon className="h-6 w-6 text-brand" aria-hidden="true" />
                <h3 className="mt-3.5 text-[18px] font-extrabold leading-[1.3]">{t(`about.pillars.${pillar.key}.title`)}</h3>
                <p className="mt-2 text-[15px] leading-[1.65] text-muted">{t(`about.pillars.${pillar.key}.description`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Promises */}
      <section id="promises" className="scroll-mt-16 bg-ink text-white">
        <div className={SECTION}>
          <div className="max-w-[660px]">
            <Eyebrow className="text-[#7fd9a8]">{t('about.promises.eyebrow')}</Eyebrow>
            <h2 className={H2}>{t('about.promises.title')}</h2>
            <p className="mt-3 text-[15.5px] leading-[1.6] text-white/[.68]">{t('about.promises.lead')}</p>
          </div>
          <ul className="mt-9 grid gap-x-[clamp(24px,3vw,44px)] md:grid-cols-2 lg:grid-cols-3">
            {t('about.promises.items').map((item) => (
              <li key={item} className="flex gap-3 border-t border-white/[.12] py-5 text-[15px] leading-[1.55] text-white/[.88]">
                <Check className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#7fd9a8]" strokeWidth={2.6} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Latest real reviews */}
      {reviews.length ? (
        <section className="border-b border-[#e6f0ea] bg-[#f1f9f4]">
          <div className={SECTION}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-[720px]">
                <Eyebrow className="text-brand-dark">{t('about.testimonials.eyebrow')}</Eyebrow>
                <h2 className={H2}>{t('about.testimonials.title')}</h2>
                <p className="mt-3 text-[15.5px] leading-[1.6] text-muted">{t('about.testimonials.lead')}</p>
              </div>
              <Link to="/reviews" className="inline-flex items-center gap-1.5 text-[14.5px] font-extrabold text-brand-dark hover:underline">
                {t('home.reviews.seeAll')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-8 grid gap-[clamp(14px,2vw,22px)] lg:grid-cols-3">
              {reviews.map((review) => (
                <figure key={review.id} className="m-0 flex flex-col rounded-[20px] border border-[#e5ebe8] bg-white p-[22px]">
                  <div className="flex gap-[3px]" role="img" aria-label={`${review.rating} / 5`}>
                    {Array.from({ length: Math.min(5, Math.round(review.rating)) }, (_, i) => (
                      <Star key={i} className="h-[15px] w-[15px] fill-[#f5b400] text-[#f5b400]" aria-hidden="true" />
                    ))}
                  </div>
                  <blockquote className="mt-3.5 flex-1">
                    <p className="line-clamp-6 text-[15px] leading-[1.65] text-[#26333f]">{review.text}</p>
                  </blockquote>
                  <figcaption className="mt-[18px] border-t border-[#f0f3f2] pt-4 text-[14px]">
                    <b className="block">{review.name || t('home.card.traveller')}</b>
                    {review.driver ? (
                      <Link to={`/drivers/${review.driver.id}#reviews`} className="mt-1 inline-block font-bold text-brand-dark hover:underline">
                        {review.driver.name}
                      </Link>
                    ) : null}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* FAQ: answers stay in the HTML while closed, so search engines read them. */}
      <section id="faq" className={`${SECTION} grid scroll-mt-16 items-start gap-[clamp(24px,3vw,48px)] lg:grid-cols-2`}>
        <div>
          <Eyebrow>{t('about.faq.eyebrow')}</Eyebrow>
          <h2 className={H2}>{t('about.faq.title')}</h2>
          <p className="mt-3 text-[15.5px] leading-[1.6] text-muted">{t('about.faq.lead')}</p>
        </div>
        <div className="border-t border-[#e2e9e5]">
          {FAQS.map((key, index) => (
            <details key={key} open={index === 0} className="group border-b border-[#e2e9e5]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-[18px] [&::-webkit-details-marker]:hidden">
                <h3 className="text-[16px] font-bold">{t(`about.faq.${key}.q`)}</h3>
                <Plus className="h-[18px] w-[18px] shrink-0 text-brand transition-transform duration-200 group-open:rotate-45" strokeWidth={2.4} aria-hidden="true" />
              </summary>
              <p className="pb-5 text-[15px] leading-[1.7] text-muted">{t(`about.faq.${key}.a`)}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Help + company details */}
      <section className="border-t border-[#eef2f0] bg-[#f6f8f7]">
        <div className={`${SECTION} grid gap-[clamp(28px,4vw,64px)] lg:grid-cols-2`}>
          <div>
            <h2 className={H2.replace('mt-3 ', '')}>{t('about.help.title')}</h2>
            <p className="mt-3 text-[15.5px] leading-[1.65] text-muted">{t('about.help.body')}</p>
            <p className="mt-3 text-[15.5px] leading-[1.65] text-muted">{t('about.help.note')}</p>
            <p className="mt-5 flex flex-wrap gap-x-7 gap-y-2 text-[15px] font-extrabold text-brand-dark">
              <Link to="/contact" className="hover:underline">{t('common.footer.contactSupport')}</Link>
              <Link to="/terms" className="hover:underline">{t('common.footer.terms')}</Link>
            </p>
          </div>
          <div>
            <h2 className="text-[19px] font-extrabold">{t('about.company.title')}</h2>
            <dl className="mt-4 text-[15px]">
              {[
                [t('about.company.name'), COMPANY.name],
                [t('about.company.number'), COMPANY.number],
                [t('about.company.country'), 'Sri Lanka'],
                [t('contact.info.phone.label'), <a key="p" href="tel:+94763021483" className="text-brand-dark hover:underline">{COMPANY.phone}</a>],
                [t('contact.info.email.label'), <a key="e" href={`mailto:${COMPANY.email}`} className="text-brand-dark hover:underline">{COMPANY.email}</a>],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-wrap justify-between gap-x-6 gap-y-0.5 border-t border-[#e2e9e5] py-3.5">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-bold">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className={`${WRAP} py-[clamp(44px,5vw,72px)]`}>
        <div className="grid items-center gap-[22px] rounded-[26px] bg-brand p-[clamp(26px,3.4vw,48px)] text-white lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div>
            <h2 className="text-[clamp(23px,2.6vw,33px)] font-extrabold leading-[1.2] tracking-[-.02em]">{t('home.cta.title')}</h2>
            <p className="mt-2.5 max-w-[560px] text-[15px] leading-[1.6] text-white/90">{t('home.cta.body')}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
            <Link to="/get-quotes" className="inline-flex items-center justify-center gap-2.5 rounded-[13px] bg-white px-6 py-[15px] text-[15.5px] font-bold text-ink">
              {t('home.cta.quote')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AboutPage;
