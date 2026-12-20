import LegalLayout, { LegalSection, legalLink } from '../components/LegalLayout.jsx';
import { getStoredToken, getStoredUser, saveReturnPath } from '../services/authToken.js';

const Point = ({ n, children }) => (
  <p>
    <b className="text-ink">{n}</b> {children}
  </p>
);

const CANCELLATION_ROWS = [
  { when: 'More than 2 days before the start date', get: 'Nothing — free cancellation' },
  { when: 'Within 2 days of the start date', get: '50% of the total hire cost' },
  { when: 'After the hire has started', get: '100% of completed days plus 50% of the days not yet completed' },
];

const DriverTermsConditions = () => {
  const updatedOn = '2026-12-19';
  // Only for signed-in drivers (and admins): the page is client-only, so this
  // runs in the browser where the stored session is available.
  const user = getStoredToken() ? getStoredUser() : null;
  if (!user || !['driver', 'admin'].includes(user.role)) {
    return (
      <section className="min-h-[60vh] bg-white font-sans text-ink">
        <div className="mx-auto max-w-[620px] px-[clamp(18px,4vw,40px)] py-[clamp(56px,9vw,120px)] text-center">
          <p className="text-[12.5px] font-extrabold uppercase tracking-[.1em] text-brand">Driver Terms &amp; Conditions</p>
          <h1 className="mt-3 text-[clamp(28px,4vw,42px)] font-extrabold leading-[1.1] tracking-[-.03em]">For registered drivers</h1>
          <p className="mt-4 text-[16px] leading-[1.6] text-muted">
            The Driver Terms &amp; Conditions are available to drivers with an account on carwithdriver.lk. Please log in to read them.
          </p>
          <a href="/login" onClick={() => saveReturnPath('/driver-terms')} className="mt-7 inline-flex rounded-[13px] bg-brand px-7 py-[15px] text-[15.5px] font-bold text-white transition hover:bg-brand-dark">
            Driver login
          </a>
        </div>
      </section>
    );
  }

  return (
    <LegalLayout
      title="Driver Terms &amp; Conditions — carwithdriver.lk"
      intro={
        <>
          <p>Last updated: {updatedOn}</p>
          <p>
            These terms apply to every driver with an account on carwithdriver.lk (&ldquo;the site&rdquo;). By listing your services, sending a quotation or accepting a booking, you agree to be bound by them. &ldquo;Admin&rdquo; means the carwithdriver.lk management team. &ldquo;Traveller&rdquo; or &ldquo;client&rdquo; means the person requesting or booking a car and driver.
          </p>
        </>
      }
    >
      <LegalSection title="1. Eligibility and account">
        <Point n="1.1">Each driver may hold one account only. Accounts are personal and must not be shared, sold or transferred.</Point>
        <div>
          <Point n="1.2">To operate on the site you must hold, and keep valid at all times:</Point>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>a valid Sri Lankan driving licence for the class of vehicle you are offering;</li>
            <li>a valid chauffeur guide / tourist driver licence where required for the services you offer;</li>
            <li>valid revenue licence, insurance and emissions certification for every vehicle listed on your profile;</li>
            <li>any registration required by the Sri Lanka Tourism Development Authority for your category of service.</li>
          </ul>
        </div>
        <Point n="1.3">Admin may request copies of the above at any time. Failure to provide them within 7 days may result in your listing being hidden until documents are supplied.</Point>
        <Point n="1.4">All information on your profile — vehicle model, year, seat capacity, air conditioning, languages spoken and photographs — must be accurate and must show your own vehicle. Stock or borrowed photographs are not permitted.</Point>
      </LegalSection>

      <LegalSection title="2. Contact details">
        <Point n="2.1">Drivers must not share personal contact details with a traveller before a booking is confirmed. This includes your phone number, WhatsApp number, email address, Facebook page, Instagram, personal website or any other means of direct contact.</Point>
        <Point n="2.2">This applies everywhere on the site, including your profile description, your quotations, and the chat/messaging system.</Point>
        <Point n="2.3">Drivers must not suggest, hint at or invite contact outside the site before confirmation. Phrases such as &ldquo;contact me directly&rdquo;, &ldquo;find me on Facebook&rdquo; or &ldquo;message me for my number&rdquo; are not permitted, whether or not the actual details are given.</Point>
        <Point n="2.4">Once a booking is confirmed, contact details are exchanged between the traveller and the driver, and you are free to communicate privately from that point onwards.</Point>
        <Point n="2.5">Attempting to take a traveller off the site in order to avoid commission is treated as a serious breach and may result in immediate and permanent removal from the site.</Point>
      </LegalSection>

      <LegalSection title="3. Quotations and messages">
        <Point n="3.1">Your quotation must match the request. Dates, total number of days, number of driver days, pick-up and drop-off locations and passenger numbers must all agree with the traveller&rsquo;s enquiry. If any detail in the enquiry is wrong or unclear, correct it in your quotation or ask the traveller through the site&rsquo;s messaging system before quoting.</Point>
        <Point n="3.2">Quotations prepared with the help of AI tools are permitted, but you are responsible for the content. Check every quotation in full before sending it. Inaccurate, generic or nonsensical quotations may be removed.</Point>
        <Point n="3.3">If a quotation of yours is removed and you do not understand why, email Admin with a link to the quotation and you will receive an explanation.</Point>
        <Point n="3.4">Do not invent rules. Telling a traveller that something is &ldquo;not allowed by the site&rdquo; when it is not covered by these terms is not permitted. If you are unsure whether something is allowed, ask Admin rather than telling the traveller.</Point>
        <Point n="3.5">If a traveller asks for a price for a separate trip that cannot be covered by the current quotation, ask them to submit a new enquiry through the site. Do not price a second hire inside an existing quotation or message.</Point>
        <Point n="3.6">The <b className="text-ink">Total price (USD)</b> field must contain the full price of the hire. It is the only figure the traveller is asked to accept, so it must already include everything you expect to be paid — the vehicle, the driver, fuel, and any third-party items you have agreed to arrange on the traveller&rsquo;s behalf, such as safari jeeps, entrance tickets, hotels, guides or boat rides.</Point>
        <Point n="3.7">Do not quote one figure for the vehicle or transport and then list further amounts for extras in the notes, in chat or anywhere else. A quotation that leaves the traveller adding up several numbers to find the real price will be removed. You may use the notes to set out an itemised breakdown of what the total covers, provided those items add up to the total you have quoted and no further payment is implied.</Point>
        <Point n="3.8">Per-kilometre rates for distance beyond the agreed itinerary, and currency exchange rates, may be explained in the notes so the traveller understands what would happen if the trip changes. Any amount you already expect to charge for the itinerary as quoted must still be inside the total price.</Point>
        <Point n="3.9">Once a price has been agreed and the booking confirmed, it may not be increased. Requesting additional money from a traveller after confirmation — for fuel, parking, driver accommodation, entrance tickets or any other reason not stated in the quotation — is a breach of these terms.</Point>
      </LegalSection>

      <LegalSection title="4. Reviews">
        <Point n="4.1">Submitting, arranging or encouraging fake reviews is prohibited. Any driver found to have done so will be permanently banned from the site.</Point>
        <Point n="4.2">Do not ask travellers to look up your reviews on other platforms, and do not discuss the number or rating of reviews your business holds elsewhere, within quotations or messages on the site.</Point>
        <Point n="4.3">You may ask a traveller for an honest review on carwithdriver.lk after the hire is complete. You may not offer a discount, refund, gift or any other incentive in exchange for a review.</Point>
        <Point n="4.4">You may add a link to your TripAdvisor profile when you sign up, or at any time from <b className="text-ink">Profile details</b> in your dashboard. Adding the link is your consent for us to import the reviews from that profile and show them on your carwithdriver.lk profile.</Point>
        <Point n="4.5">The TripAdvisor profile you link must be your own business. Imported reviews are shown as having come from TripAdvisor and are not presented as carwithdriver.lk reviews. Linking a profile that is not yours is treated as a fake review under 4.1.</Point>
        <Point n="4.6">You may remove the link at any time from Profile details. Once it is removed we stop importing from that profile, and reviews already imported from it are taken off your carwithdriver.lk profile.</Point>
        <Point n="4.7">Clause 4.2 is unaffected by this. Your imported reviews may appear on your profile, but you still may not direct travellers to other platforms or discuss your off-site ratings inside quotations or messages.</Point>
      </LegalSection>

      <LegalSection title="5. Carrying out the hire">
        <Point n="5.1">Freelance drivers must personally carry out the hires they accept. Passing a hire to another driver, or using another company&rsquo;s vehicle or driver to complete it, is not permitted without the prior written agreement of Admin and the traveller.</Point>
        <Point n="5.2">Registered companies with more than one driver may assign a hire to another of their own drivers, provided the traveller is informed before the start date.</Point>
        <Point n="5.3">If illness, breakdown or another emergency prevents you from carrying out a confirmed hire, inform the traveller and Admin immediately so that a replacement can be arranged.</Point>
        <Point n="5.4">You must respond to messages from confirmed travellers within a reasonable time — normally within 24 hours — up to and during the hire.</Point>
        <Point n="5.5">You are responsible for the safety and lawful conduct of the hire, including observing speed limits, working hours and rest, and carrying valid insurance for your passengers throughout.</Point>
        <Point n="5.6">The traveller pays you directly, with <b className="text-ink">no deposit</b>: <b className="text-ink">50% of the hire price on the first day</b> and the rest on the last day. For a one-day hire, the full price is paid on arrival. You may not ask for a deposit, an advance, or any amount before it is due under this clause.</Point>
      </LegalSection>

      <LegalSection title="6. Commission">
        <Point n="6.1">Commission on every hire booked through the site is <b className="text-ink">8% of the total hire value</b>.</Point>
        <Point n="6.2">For hires that start on or after <b className="text-ink">1 January 2027</b>, commission is paid for each hire separately. It can be paid from the day the hire starts and must be paid by the <b className="text-ink">end of the third day after the hire ends</b> (Sri Lanka time). For example, commission on a hire that ends on 10 January is due by the end of 13 January. For hires that start before 1 January 2027, commission for each calendar month must be paid by the <b className="text-ink">end of the 10th of the following month</b>. In both cases, use the bank details in the My Earnings tab of your driver dashboard and upload the transfer slip there. One transfer and one slip can cover several hires.</Point>
        <Point n="6.3">Where carwithdriver.lk has offered the traveller a promotional discount of between <b className="text-ink">3% and 5%</b>, the amount of that discount is deducted from the commission payable by the driver. For example, on a hire valued at LKR 100,000 with a 3% traveller discount, commission is 8% − 3% = 5%, i.e. LKR 5,000.</Point>
        <Point n="6.4">Commission is calculated on the agreed hire price for the car and driver. It is not charged on third-party items paid separately by the traveller, such as entrance tickets, safari jeeps or hotel bookings.</Point>
        <Point n="6.5">If commission is not paid by its deadline, your account is <b className="text-ink">frozen</b>: you cannot send quotations or messages, travellers cannot book you, and your profile is hidden from the site. Uploading the transfer slip for all overdue commission lifts the freeze while we check it. If we do not accept the slip, we will tell you why, and the original deadline applies again.</Point>
        <Point n="6.6">Commission is not charged where the traveller cancels a hire and no payment becomes due to the driver under section 7. Where a cancellation results in a partial payment to the driver, commission is charged on the amount actually received. If a hire is cancelled after it has started, its commission is put on hold until Admin has decided the amount. You then have at least three days to pay.</Point>
        <Point n="6.7">Commission may be charged in full on a hire that is cancelled because of the driver. This includes, without limitation: failing to communicate with the traveller after confirmation; not having a suitable vehicle available (genuine illness and breakdown excluded); or attempting to change the agreed price. Admin will decide each case on its own circumstances.</Point>
        <Point n="6.8"><b className="text-ink">Late payment fee.</b> If commission is not paid by the deadline, a late payment fee of <b className="text-ink">50% of the unpaid commission (minimum US$5)</b> is added on the day after the deadline.</Point>
        <Point n="6.9"><b className="text-ink">Interest.</b> Unpaid commission also carries interest of <b className="text-ink">5% of the unpaid commission for every full month</b> after the deadline, until it is paid. Interest never exceeds the amount of the unpaid commission itself.</Point>
        <Point n="6.10">The late payment fee and interest apply to commission whose payment deadline falls on or after <b className="text-ink">11 December 2026</b>, when this version of the terms took effect; for commission paid by month, the first month they can apply to is December 2026 (due by 10 January 2027). No late payment fee or interest is added while we are checking a slip you have uploaded. Any charges are shown in My Earnings and must be paid together with the commission.</Point>
        <Point n="6.11">Commission, late payment fees and interest that remain unpaid are a debt owed to Car With Driver (PVT) Ltd. We may recover them through a letter of demand, mediation or court proceedings, and you are liable for the reasonable costs of recovering them.</Point>
      </LegalSection>

      <LegalSection title="7. Cancellation policy">
        <p>All drivers must honour the following cancellation policy. It is shown to travellers at the time of booking and forms part of the agreement between the driver and the traveller.</p>
        <div className="border-b border-[#e2e9e5] text-[14.5px] leading-[1.5]">
          <div className="grid grid-cols-2 gap-4 pb-2 text-xs font-extrabold uppercase tracking-[.06em] text-muted-soft">
            <div>When the traveller cancels</div>
            <div>Amount payable to the driver</div>
          </div>
          {CANCELLATION_ROWS.map((row) => (
            <div key={row.when} className="grid grid-cols-2 gap-4 border-t border-[#e2e9e5] py-3.5">
              <div className="font-semibold">{row.when}</div>
              <div className="font-extrabold text-ink">{row.get}</div>
            </div>
          ))}
        </div>
        <Point n="7.1">&ldquo;Days&rdquo; means the hire days set out in the confirmed booking.</Point>
        <Point n="7.2">Drivers may not apply a stricter cancellation policy, and may not request a deposit (see 5.6) or any cancellation charge above the amounts shown.</Point>
        <Point n="7.3">A driver may choose to waive or reduce these charges as a gesture of goodwill, but may not demand more.</Point>
        <Point n="7.4">If a driver cancels a confirmed hire, no cancellation charge is payable by the traveller and any advance payment must be refunded in full. Repeated cancellations by a driver will result in removal from the site.</Point>
        <Point n="7.5">Where a hire cannot go ahead because of events outside the control of either party — natural disaster, civil unrest, government restrictions, closure of a border or airport — Admin will decide a fair outcome, normally payment for completed days only.</Point>
        <Point n="7.6">If a traveller cancels outside the site and the cancellation is not recorded on your account, email Admin with evidence — an email or WhatsApp conversation with the traveller — so that your commission can be adjusted.</Point>
      </LegalSection>

      <LegalSection title="8. Monitoring and enforcement">
        <Point n="8.1">All quotations and messages sent through the site are monitored by Admin.</Point>
        <Point n="8.2">A first breach of these terms will normally result in a warning. Repeating a breach after a warning, or repeating any wording that Admin has previously warned you about, will result in further action.</Point>
        <Point n="8.3">Depending on the seriousness of the breach, action may include: removal of a quotation, a warning, hiding your listing from search results, suspension of your account, or permanent removal from the site.</Point>
        <Point n="8.4">The following are treated as serious breaches and may result in immediate removal without a prior warning: fake reviews, sharing contact details in order to avoid commission, providing false documents, and any conduct that endangers or harasses a traveller.</Point>
        <Point n="8.5">Admin&rsquo;s decision is final in all disputes between drivers and travellers arising on the site.</Point>
      </LegalSection>

      <LegalSection title="9. General">
        <Point n="9.1">Drivers are independent operators. Nothing in these terms creates an employment relationship, partnership or agency between the driver and carwithdriver.lk.</Point>
        <Point n="9.2">carwithdriver.lk is an introduction platform. The contract for the hire itself is between the driver and the traveller. The driver is responsible for the vehicle, the service and all applicable taxes and licences.</Point>
        <Point n="9.3">Drivers are responsible for their own income tax and any other liabilities arising from their earnings.</Point>
        <Point n="9.4">Admin may amend these terms at any time. Drivers will be notified and continued use of the site after notification constitutes acceptance.</Point>
        <Point n="9.5">These terms are governed by the laws of Sri Lanka.</Point>
      </LegalSection>

      <LegalSection title="10. Changes to these terms">
        <Point n="10.1">We may update these terms. We will email every driver about a change before it takes effect, and the date of the latest version is shown at the top of this page.</Point>
        <Point n="10.2">By continuing to list your services, send quotations or accept bookings after a change takes effect, you accept the updated terms.</Point>
      </LegalSection>

      <LegalSection title="Questions?">
        <p>
          Email <a className={legalLink} href="mailto:hello@carwithdriver.lk">hello@carwithdriver.lk</a> and we will get back to you.
        </p>
      </LegalSection>
    </LegalLayout>
  );
};

export default DriverTermsConditions;
