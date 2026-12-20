export const legalLink = 'font-semibold text-brand-dark underline underline-offset-2';

export const LegalSection = ({ title, children }) => (
  <section className="mt-9">
    <h2 className="text-[20px] font-bold leading-[1.35] tracking-[-.01em]">{title}</h2>
    <div className="mt-3 space-y-3 text-[16px] leading-[1.7] text-ink-soft">{children}</div>
  </section>
);

// Plain single-column page shared by the Privacy Policy, Terms and Driver Terms.
const LegalLayout = ({ eyebrow, title, intro, notice, children }) => (
  <div className="bg-white font-sans text-ink">
    <div className="mx-auto max-w-[800px] px-[clamp(18px,4vw,40px)] py-[clamp(36px,5vw,72px)]">
      {eyebrow ? <p className="mb-2 text-[14px] font-semibold text-muted">{eyebrow}</p> : null}
      <h1 className="text-[clamp(27px,3.4vw,38px)] font-extrabold leading-[1.15] tracking-[-.02em] [overflow-wrap:anywhere]">{title}</h1>
      <div className="mt-4 space-y-3 text-[16px] leading-[1.7] text-muted">{intro}</div>
      {notice ? <p className="mt-4 text-[15px] leading-[1.6] text-muted">{notice}</p> : null}
      {children}
    </div>
  </div>
);

export default LegalLayout;
