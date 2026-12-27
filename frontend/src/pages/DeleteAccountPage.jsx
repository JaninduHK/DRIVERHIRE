import LegalLayout, { LegalSection, legalLink } from '../components/LegalLayout.jsx';

// Public page that explains how to delete an account (linked from the Play Store
// listing, which requires one). English only. Keep it in step with what
// backend/services/accountDeletionService.js actually erases and keeps.
const email = (
  <a className={legalLink} href="mailto:hello@carwithdriver.lk?subject=Delete%20my%20account">
    hello@carwithdriver.lk
  </a>
);

const DeleteAccountPage = () => (
  <LegalLayout
    eyebrow="Your account"
    title="Delete your CarWithDriver account"
    intro={
      <p>
        You can delete your account yourself in the CarWithDriver app or on this website. If you can&rsquo;t sign in,
        email us and we will do it for you.
      </p>
    }
  >
    <LegalSection title="Before you start">
      <p>
        If you have a trip coming up, cancel it first. An account can&rsquo;t be deleted while a booking is still
        ahead or in progress.
      </p>
    </LegalSection>

    <LegalSection title="In the app">
      <ol className="list-decimal space-y-2 pl-5">
        <li>Open the CarWithDriver app and go to the Profile tab.</li>
        <li>Tap Delete my account at the bottom of the page, then confirm.</li>
      </ol>
    </LegalSection>

    <LegalSection title="On the website">
      <ol className="list-decimal space-y-2 pl-5">
        <li>
          Sign in at carwithdriver.lk and open your{' '}
          <a className={legalLink} href="/dashboard?tab=settings">
            dashboard settings
          </a>
          .
        </li>
        <li>Under Delete account, follow the steps to confirm.</li>
      </ol>
    </LegalSection>

    <LegalSection title="By email">
      <p>
        Email {email} from the address you use for your account, with the subject &ldquo;Delete my account&rdquo;. We
        will reply to confirm once it is done.
      </p>
    </LegalSection>

    <LegalSection title="What we delete">
      <ul className="list-disc space-y-2 pl-5">
        <li>Your name, email address, phone number, home address and profile photo</li>
        <li>Your sign-in sessions, and notifications to your devices</li>
        <li>Your open quote requests, so drivers no longer see them</li>
      </ul>
    </LegalSection>

    <LegalSection title="What we keep">
      <ul className="list-disc space-y-2 pl-5">
        <li>
          Past bookings, without your name or contact details, because we have to keep payment and tax records.
        </li>
        <li>Reviews you wrote stay on drivers&rsquo; profiles, shown as &ldquo;Former traveller&rdquo;.</li>
        <li>Messages you sent stay in the driver&rsquo;s chat, without your name.</li>
      </ul>
      <p>
        Driver accounts: our administrators keep a private record of the driver&rsquo;s name, contact details, licence
        and trip history for 7 years, because we are legally required to account for who drove on the platform. It is
        never shown to travellers or other drivers, and it is deleted automatically after those 7 years.
      </p>
      <p>Questions about your data? Email {email}.</p>
    </LegalSection>
  </LegalLayout>
);

export default DeleteAccountPage;
