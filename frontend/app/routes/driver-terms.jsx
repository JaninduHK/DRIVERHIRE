import { clientOnly } from '../lib/clientRoute.jsx';
import { noindexMeta } from '../lib/seo.js';
import DriverTermsConditions from '../../src/pages/DriverTermsConditions.jsx';

// Readable by signed-in drivers only, so it is client-only and kept out of search.
export const meta = () => noindexMeta({ title: 'Driver Terms & Conditions | carwithdriver.lk' });

export default clientOnly(DriverTermsConditions);
