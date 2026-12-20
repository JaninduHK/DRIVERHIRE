import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Ban, Check, Info, Wallet } from 'lucide-react';
import StoreBadges from '../components/StoreBadges.jsx';


const DOCUMENTS = [
  'Your driving licence',
  'Chauffeur guide / tourist driver licence, if you hold one',
  'Vehicle registration book (for each vehicle)',
  'Valid insurance certificate',
  'Revenue licence',
];

const PROFILE_ITEMS = [
  { title: 'A clear photo of yourself.', body: 'Travellers want to see who will be driving them. A friendly, well-lit photo works best.' },
  { title: 'Your description.', body: 'Write about your experience, the areas you know well, the kind of trips you enjoy, and what travellers can expect from you. A few honest paragraphs beat one line.' },
  { title: 'Languages you speak.', body: 'Be realistic about your level.' },
  { title: 'Years of driving experience', body: 'and any tourism training or licences.' },
  { title: 'The regions you cover.', body: '' },
];

const VEHICLE_ITEMS = [
  'Make, model and year',
  'Number of passenger seats and luggage capacity',
  'Air conditioning',
  'Real photographs — outside, inside and luggage space',
];

const QUOTE_TIPS = [
  { title: 'Check the details first', body: 'Dates, total number of days, driver days, pick-up and drop-off points, number of passengers. If something looks wrong or unclear, correct it in your quote or ask the traveller before quoting.' },
  { title: 'Write to the traveller, not to everyone', body: 'Mention the specific places in their itinerary. Suggest a change if you think the plan is too rushed — travellers appreciate honest local advice, and it is often what wins the booking.' },
  { title: 'Be clear about what is included', body: 'Fuel, tolls, parking, your accommodation and meals, and the kilometre allowance. Say what happens if extra kilometres are needed. Being vague here causes arguments later.' },
  { title: 'Reply quickly', body: 'Travellers usually receive several quotes. The first good reply is often the one they talk to.' },
  { title: 'If you use AI to help you write, read it through properly', body: 'You are responsible for what your quote says, and generic or inaccurate quotes get removed.' },
];

const CONFIRMED_STEPS = [
  'Contact details are exchanged, and you can now message or call each other directly.',
  'Confirm the pick-up point and time in writing.',
  'Stay in touch. A short message a few days before arrival reassures travellers enormously, especially if it is their first visit to Sri Lanka.',
];

const CANCELLATION_ROWS = [
  { when: 'More than 2 days before the start date', get: 'Nothing', tone: 'text-muted' },
  { when: 'Within 2 days of the start date', get: '50% of the total cost', tone: 'text-ink' },
  { when: 'After the tour has started', get: '100% of completed days + 50% of remaining days', tone: 'text-brand-dark' },
];

const APP_FEATURES = [
  'Quote requests, wherever you are',
  'Messages with instant notifications',
  'Your bookings and trip briefs',
  'Add and edit vehicles',
];

const CHECKLIST = [
  'Real photo of yourself and your own vehicle',
  'A full, personal profile description',
  'Reply to quote requests fast',
  'Quote the actual itinerary, not a template',
  'Say clearly what is and is not included',
  'Keep all contact on the site until the booking is confirmed',
  'Ask every happy traveller for a review',
];

const PAGE_SECTIONS = [
  { id: 'register', label: 'Getting started' },
  { id: 'work', label: 'How work reaches you' },
  { id: 'quotes', label: 'Sending a good quote' },
  { id: 'discuss', label: 'Discuss and clarify' },
  { id: 'confirmed', label: 'Booking confirmed' },
  { id: 'cancellations', label: 'Cancellations' },
  { id: 'reviews', label: 'After the tour' },
  { id: 'app', label: 'Mobile app' },
  { id: 'checklist', label: 'Quick checklist' },
];

// Same width, side padding and vertical rhythm as the homepage sections.
const WRAP = 'mx-auto max-w-[1200px] px-[clamp(18px,4vw,40px)]';
const BAND = `${WRAP} py-[clamp(44px,5vw,78px)]`;
const SPLIT = 'grid items-start gap-[clamp(24px,3vw,56px)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]';
const ANCHOR = 'scroll-mt-[120px] lg:scroll-mt-16';
const BODY = 'text-[15.5px] leading-[1.65] text-muted';
const LINK = 'font-bold text-brand-dark hover:underline';

const SectionHead = ({ eyebrow, title, children, dark = false }) => (
  <div className="max-w-[640px]">
    <p className={`text-[12.5px] font-extrabold uppercase tracking-[.1em] ${dark ? 'text-[#7fd9a8]' : 'text-brand'}`}>{eyebrow}</p>
    <h2 className={`mt-3 text-[clamp(25px,3vw,36px)] font-extrabold leading-[1.15] tracking-[-.02em] ${dark ? 'text-white' : ''}`}>{title}</h2>
    {children ? <p className={`mt-3 text-[15.5px] leading-[1.6] ${dark ? 'text-white/[.68]' : 'text-muted'}`}>{children}</p> : null}
  </div>
);

const HeroStat = ({ label, value }) => (
  <div>
    <dt className="text-[clamp(10px,2.6vw,12px)] font-bold uppercase leading-[1.3] tracking-[.03em] text-muted-soft">{label}</dt>
    <dd className="mt-[5px] text-[clamp(17px,4.4vw,21px)] font-extrabold">{value}</dd>
  </div>
);

const CheckList = ({ items, className = '' }) => (
  <ul className={`grid gap-x-8 gap-y-[11px] sm:grid-cols-2 ${className}`}>
    {items.map((item) => (
      <li key={item} className="flex items-start gap-2.5 text-[14.5px] font-semibold leading-[1.5]">
        <Check className="mt-[3px] h-4 w-4 flex-shrink-0 text-brand" strokeWidth={3} />
        {item}
      </li>
    ))}
  </ul>
);

const Step = ({ n, title, children }) => (
  <li className="grid gap-x-[clamp(24px,3vw,56px)] gap-y-4 border-t border-[#e9efec] py-[clamp(24px,3vw,36px)] lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
    <div className="flex items-center gap-3.5 self-start">
      <span className="grid h-[38px] w-[38px] flex-shrink-0 place-items-center rounded-xl bg-ink text-[15px] font-extrabold text-[#7fd9a8]">{n}</span>
      <h3 className="text-[19px] font-extrabold tracking-[-.01em]">{title}</h3>
    </div>
    <div className="space-y-4">{children}</div>
  </li>
);

const Note = ({ tone, icon: Icon, children }) => (
  <p className={`flex gap-3 rounded-[14px] px-4 py-3.5 text-[14.5px] leading-[1.6] ${tone === 'rose' ? 'bg-[#fff1f3] text-[#9f1f3c]' : 'bg-[#fdf6e6] text-[#7a5410]'}`}>
    <Icon className="mt-0.5 h-[18px] w-[18px] flex-shrink-0" />
    <span>{children}</span>
  </p>
);

const DriverGuide = () => (
  <div className="bg-white font-sans text-ink">
    {/* Hero */}
    <section className="border-b border-[#eef2f0] bg-gradient-to-b from-[#f1f9f4] to-white">
      <div className={`${WRAP} grid items-center gap-[clamp(28px,4vw,54px)] pb-[clamp(30px,4vw,56px)] pt-[clamp(34px,5vw,72px)] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]`}>
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#d6ece0] bg-white px-3 py-[7px] text-[12.5px] font-bold text-brand-dark">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" />
            For drivers &amp; chauffeur guides
          </span>
          <h1 className="mt-[18px] text-[clamp(31px,4.6vw,50px)] font-extrabold leading-[1.08] tracking-[-.03em]">
            Everything you need to get work through <span className="text-brand">carwithdriver.lk</span>
          </h1>
          <p className="mt-4 max-w-[560px] text-[clamp(15.5px,1.4vw,18px)] leading-[1.6] text-muted">
            From creating your account to finishing your first tour — and the habits that win you the next one.
          </p>
          <div className="mt-[26px] grid max-w-[520px] grid-cols-1 gap-3 sm:grid-cols-2">
            <Link
              to="/register/driver"
              className="inline-flex items-center justify-center gap-2.5 rounded-[13px] bg-brand px-6 py-[15px] text-[15.5px] font-bold text-white shadow-[0_12px_26px_-12px_rgba(16,163,90,.65)] transition hover:bg-brand-dark"
            >
              Register free <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
            </Link>
            <a
              href="#checklist"
              className="inline-flex items-center justify-center rounded-[13px] border-[1.5px] border-[#dde4e1] bg-white px-6 py-[15px] text-[15.5px] font-bold text-ink transition hover:border-brand"
            >
              Jump to the checklist
            </a>
          </div>
          <dl className="mt-8 grid max-w-[560px] grid-cols-2 gap-[clamp(8px,2.5vw,14px)] border-t border-[#e4ece7] pt-[26px]">
            <HeroStat label="To join" value="Free" />
            <HeroStat label="Approval" value="1–2 days" />
          </dl>
        </div>

        {/* On this page (desktop); phones get the strip below */}
        <nav
          aria-label="On this page"
          className="hidden rounded-[24px] border border-[#e5ebe8] bg-white p-[clamp(20px,2.4vw,28px)] shadow-[0_28px_60px_-32px_rgba(15,31,45,.28)] lg:block"
        >
          <h2 className="text-[19px] font-extrabold tracking-[-.01em]">On this page</h2>
          <ol className="mt-3">
            {PAGE_SECTIONS.map((s, i) => (
              <li key={s.id} className={i ? 'border-t border-[#f0f3f2]' : ''}>
                <a href={`#${s.id}`} className="group flex items-center gap-3 py-[11px] text-[14.5px] font-bold text-ink-soft transition hover:text-brand-dark">
                  <span className="w-5 text-[13px] font-extrabold text-brand">{i + 1}</span>
                  <span className="flex-1">{s.label}</span>
                  <ArrowRight className="h-4 w-4 text-[#c3ccd3] transition group-hover:translate-x-0.5 group-hover:text-brand" />
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </section>

    <nav aria-label="On this page" className="sticky top-16 z-30 border-b border-[#eef2f0] bg-white/95 py-2.5 backdrop-blur lg:hidden">
      <div className="flex gap-2 overflow-x-auto px-[clamp(18px,4vw,40px)] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {PAGE_SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="inline-flex h-[38px] flex-shrink-0 items-center whitespace-nowrap rounded-full border-[1.5px] border-[#e2e8ea] bg-white px-[13px] text-[13px] font-semibold text-ink-soft transition hover:border-muted-soft"
          >
            {s.label}
          </a>
        ))}
      </div>
    </nav>

    {/* Getting started */}
    <section id="register" className={`${ANCHOR} ${WRAP} pb-[clamp(20px,3vw,42px)] pt-[clamp(44px,5vw,78px)]`}>
      <SectionHead eyebrow="Getting started" title="Four steps to a live profile">
        Registration is free. Every account is checked by hand before it goes live, so travellers know each driver on the site is real and licensed.
      </SectionHead>
      <ol className="mt-8">
        <Step n={1} title="Register">
          <p className={BODY}>Create your driver account with your name, email and phone number. Registration is free.</p>
        </Step>
        <Step n={2} title="Wait for admin approval">
          <p className={BODY}>Our team checks every new account by hand before it goes live. We do this so travellers know that every driver on the site is real and licensed.</p>
          <p className="text-[14.5px] font-extrabold">Have these ready — we may ask for them</p>
          <CheckList items={DOCUMENTS} />
          <p className={BODY}>You will receive an email as soon as your account is approved. If we need anything else, we will tell you exactly what is missing.</p>
        </Step>
        <Step n={3} title="Complete your profile">
          <p className={BODY}>Your profile is what travellers read before they decide to book you. A complete profile gets far more enquiries than an empty one.</p>
          <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {PROFILE_ITEMS.map((p) => (
              <li key={p.title} className="flex items-start gap-2.5 text-[14.5px] leading-[1.6] text-muted">
                <Check className="mt-[3px] h-4 w-4 flex-shrink-0 text-brand" strokeWidth={3} />
                <span><b className="text-ink">{p.title}</b> {p.body}</span>
              </li>
            ))}
          </ul>
          <Note tone="rose" icon={AlertTriangle}>
            <b>Important:</b> do not put your phone number, WhatsApp, email, Facebook or website in your profile description. Contact details are exchanged automatically once a booking is confirmed. Profiles containing contact details are sent back for editing.
          </Note>
        </Step>
        <Step n={4} title="Add your vehicles">
          <p className={BODY}>Add every vehicle you can offer. For each one, include:</p>
          <CheckList items={VEHICLE_ITEMS} />
          <p className={BODY}>
            <b className="text-ink">Real photographs of your own vehicle</b> — outside, inside and the luggage space. Do not use photos from the internet. Travellers filter by vehicle type and size, so an accurate listing puts you in front of the right people.
          </p>
        </Step>
      </ol>
    </section>

    {/* How work reaches you */}
    <section id="work" className={`${ANCHOR} border-y border-[#eef2f0] bg-[#f6f8f7]`}>
      <div className={BAND}>
        <SectionHead eyebrow="How work reaches you" title="You are now ready to receive bookings" />
        <div className="mt-8 grid gap-[clamp(14px,2vw,22px)] md:grid-cols-2">
          <article className="rounded-[20px] border border-[#e9edeb] bg-white p-6">
            <span className="rounded-full bg-[#e9f8ef] px-2.5 py-[5px] text-xs font-bold text-brand-dark">Option 1</span>
            <h3 className="mt-4 text-[17.5px] font-extrabold">Direct bookings</h3>
            <p className="mt-2 text-[14.5px] leading-[1.6] text-muted">
              Travellers browsing the site can book you directly from your profile. You will be notified straight away. Nothing is needed from you beforehand — this is why a complete profile and good photos matter so much.
            </p>
          </article>
          <article className="rounded-[20px] border border-[#e9edeb] bg-white p-6">
            <span className="rounded-full bg-[#e9f8ef] px-2.5 py-[5px] text-xs font-bold text-brand-dark">Option 2</span>
            <h3 className="mt-4 text-[17.5px] font-extrabold">Quote requests</h3>
            <p className="mt-2 text-[14.5px] leading-[1.6] text-muted">
              Travellers who want a tailored itinerary post a quote request. Go to <Link to="/briefs" className={LINK}>Tour Briefs</Link> and you will find trips that match the vehicles and areas you cover.
            </p>
          </article>
        </div>
      </div>
    </section>

    {/* Sending a good quote: the heading takes the first of six cells */}
    <section id="quotes" className={`${ANCHOR} ${BAND} grid gap-x-[clamp(24px,3vw,48px)] gap-y-9 sm:grid-cols-2 lg:grid-cols-3`}>
      <SectionHead eyebrow="Winning the job" title="How to send a good quote">
        Open the request, read it carefully, and click <b className="text-ink">Send offer</b>.
      </SectionHead>
      {QUOTE_TIPS.map((q) => (
        <article key={q.title} className="border-t-2 border-brand pt-4">
          <h3 className="text-[17px] font-extrabold leading-[1.3]">{q.title}</h3>
          <p className="mt-2 text-[14.5px] leading-[1.6] text-muted">{q.body}</p>
        </article>
      ))}
    </section>

    {/* Discuss and clarify */}
    <section id="discuss" className={`${ANCHOR} border-t border-[#eef2f0]`}>
      <div className={`${BAND} ${SPLIT}`}>
        <SectionHead eyebrow="Before confirmation" title="Discuss and clarify" />
        <div className="space-y-4">
          <p className={BODY}>
            The traveller will reply through the site&rsquo;s message system. Use this stage to agree everything: the route, the daily start times, the hotels, any extra stops, and who is paying for entrance tickets and safari jeeps.
          </p>
          <p className={BODY}>
            You may discuss prices for third-party items like safaris, entrance tickets and hotels. Keep all conversation on the site until the booking is confirmed — no phone numbers, no WhatsApp, no email.
          </p>
          <Note tone="amber" icon={Info}>
            <b>Send a new offer if anything changes.</b> If the traveller adds days, changes the route or switches vehicle, send an updated offer rather than agreeing to a different price in a message. The confirmed offer is the price for the trip, and it cannot be increased afterwards.
          </Note>
        </div>
      </div>
    </section>

    {/* Booking confirmed */}
    <section id="confirmed" className={`${ANCHOR} bg-ink`}>
      <div className={`${BAND} ${SPLIT}`}>
        <SectionHead dark eyebrow="Booking confirmed" title="Congratulations — now keep it smooth" />
        <div>
          <ol>
            {CONFIRMED_STEPS.map((c, i) => (
              <li key={c} className={`flex gap-4 py-4 ${i ? 'border-t border-white/10' : 'lg:pt-0'}`}>
                <span className="w-5 flex-shrink-0 text-[17px] font-extrabold leading-[1.5] text-[#7fd9a8]">{i + 1}</span>
                <span className="text-[15.5px] leading-[1.65] text-white/85">{c}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 flex gap-3 border-t border-white/10 pt-6 text-[16px] font-extrabold leading-[1.5] text-white">
            <Wallet className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#7fd9a8]" />
            The traveller pays you 50% on the first day and the rest on the last day (a one-day hire: in full on arrival).
          </p>
        </div>
      </div>
    </section>

    {/* Cancellations */}
    <section id="cancellations" className={`${ANCHOR} ${BAND} ${SPLIT}`}>
      <SectionHead eyebrow="Cancellations" title="Cancellation policy">
        This is the same for every driver on the site.
      </SectionHead>
      <div className="rounded-[22px] border border-[#e5ebe8] bg-[#f7faf8] p-[clamp(20px,2.4vw,28px)]">
        <div className="grid grid-cols-2 gap-4 text-xs font-extrabold uppercase tracking-[.06em] text-muted-soft">
          <span>Traveller cancels</span>
          <span>You receive</span>
        </div>
        <dl className="mt-1">
          {CANCELLATION_ROWS.map((row) => (
            <div key={row.when} className="grid grid-cols-2 items-center gap-4 border-b border-[#e2e9e5] py-4 text-[14.5px] leading-[1.45]">
              <dt className="font-semibold text-ink-soft">{row.when}</dt>
              <dd className={`font-extrabold ${row.tone}`}>{row.get}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[14.5px] text-muted">
          Full details are in the <Link to="/driver-terms" className={LINK}>Driver Terms &amp; Conditions</Link>.
        </p>
      </div>
    </section>

    {/* After the tour */}
    <section id="reviews" className={`${ANCHOR} border-y border-[#e6f0ea] bg-[#f1f9f4]`}>
      <div className={`${BAND} ${SPLIT}`}>
        <SectionHead eyebrow="After the tour" title="Ask for an honest review" />
        <div className="space-y-4">
          <p className={BODY}>
            Reviews are the single biggest factor in winning future bookings, and a driver with several genuine reviews will always be chosen over one with none.
          </p>
          <p className="flex gap-3 text-[15px] font-bold leading-[1.6] text-[#9f1f3c]">
            <Ban className="mt-[3px] h-[18px] w-[18px] flex-shrink-0" />
            Never write fake reviews or pay for them. It is the one thing that gets an account permanently banned.
          </p>
        </div>
      </div>
    </section>

    {/* Mobile app */}
    <section id="app" className={`${ANCHOR} ${BAND} ${SPLIT}`}>
      <SectionHead eyebrow="Mobile app" title="Get the mobile app">
        Manage your quote requests, messages, bookings and vehicles from your phone — and get a notification the moment a traveller replies.
      </SectionHead>
      <div>
        <CheckList items={APP_FEATURES} />
        <StoreBadges className="mt-7 sm:flex-row [&>a]:sm:min-w-[190px]" />
      </div>
    </section>

    {/* Quick checklist */}
    <section id="checklist" className={`${ANCHOR} border-t border-[#eef2f0] bg-[#f6f8f7]`}>
      <div className={BAND}>
        <SectionHead eyebrow="Quick checklist" title="Seven habits that get you more bookings" />
        <ol className="mt-7 grid gap-x-[clamp(24px,4vw,60px)] md:grid-cols-2">
          {CHECKLIST.map((c, i) => (
            <li key={c} className="flex items-baseline gap-4 border-t border-[#e2e9e5] py-4 text-[16px] font-bold leading-[1.45]">
              <span className="w-5 flex-shrink-0 font-extrabold text-brand">{i + 1}</span>
              {c}
            </li>
          ))}
        </ol>
      </div>
    </section>

    {/* Register and help */}
    <section id="help" className={`${WRAP} py-[clamp(44px,5vw,72px)]`}>
      <div className="grid grid-cols-1 items-center gap-[22px] rounded-[26px] bg-brand p-[clamp(26px,3.4vw,48px)] lg:grid-cols-2">
        <div>
          <p className="text-[12.5px] font-extrabold uppercase tracking-[.1em] text-white/80">Not registered yet?</p>
          <h2 className="mt-3 text-[clamp(23px,2.6vw,33px)] font-extrabold leading-[1.2] tracking-[-.02em] text-white">Free to join</h2>
          <p className="mt-2.5 max-w-[560px] text-[15px] leading-[1.6] text-white/90">
            Approval usually takes 1–2 working days. Need help? Email hello@carwithdriver.lk and we will get back to you.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link to="/register/driver" className="inline-flex items-center justify-center rounded-[13px] bg-white px-6 py-[15px] text-[15.5px] font-bold text-ink">
            Create driver account
          </Link>
          <a href="mailto:hello@carwithdriver.lk" className="inline-flex items-center justify-center rounded-[13px] border border-white/40 bg-white/[0.16] px-6 py-[15px] text-[15.5px] font-bold text-white">
            Email us
          </a>
        </div>
      </div>
    </section>
  </div>
);

export default DriverGuide;
