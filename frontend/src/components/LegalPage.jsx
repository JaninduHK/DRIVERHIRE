import { DEFAULT_LOCALE } from '../i18n/locales.js';
import { Trans, useI18n } from '../i18n/I18nProvider.jsx';
import LegalLayout, { LegalSection, legalLink } from './LegalLayout.jsx';

const emailLink = <a className={legalLink} href="mailto:hello@carwithdriver.lk" />;

// Terms and Privacy share one layout. Their text is in legal.json as
// { eyebrow, title, intro, sections: [{ title, paragraphs?, items? }] }.
// Translated versions say the English text is the binding one.
const LegalPage = ({ doc, englishPath }) => {
  const { t, locale } = useI18n();
  const updatedOn = '2024-06-01';
  const sections = t(`legal.${doc}.sections`);

  return (
    <LegalLayout
      eyebrow={t(`legal.${doc}.eyebrow`)}
      title={t(`legal.${doc}.title`)}
      intro={<p>{t(`legal.${doc}.intro`, { date: updatedOn })}</p>}
      notice={
        locale !== DEFAULT_LOCALE ? (
          <Trans
            k="legal.englishPrevails"
            components={{ link: <a href={englishPath} hrefLang="en" lang="en" className="font-bold underline" /> }}
          />
        ) : null
      }
    >
      {(Array.isArray(sections) ? sections : []).map((section) => (
        <LegalSection key={section.title} title={section.title}>
          {(section.paragraphs || []).map((paragraph) => (
            <p key={paragraph}>
              <Trans text={paragraph} components={{ email: emailLink }} />
            </p>
          ))}
          {section.items ? (
            <ul className="list-disc space-y-2 pl-5">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </LegalSection>
      ))}
    </LegalLayout>
  );
};

export default LegalPage;
