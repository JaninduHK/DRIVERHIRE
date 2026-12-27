import { buildMeta } from '../lib/seo.js';

export function meta() {
  return buildMeta({
    title: 'Delete your account | carwithdriver.lk',
    description:
      'How to delete your CarWithDriver account in the app, on the website or by email, and what is deleted and kept.',
    path: '/delete-account',
    alternates: false,
  });
}

export { default } from '../../src/pages/DeleteAccountPage.jsx';
