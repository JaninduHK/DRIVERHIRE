import { Lock } from 'lucide-react';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ['2026-11', 'trip of 10–12 Jan 2027'] -> 'November 2026, trip of 10–12 Jan 2027'
const formatPeriods = (periods) => {
  const names = (periods || []).map((key) => {
    const [year, month] = String(key).split('-').map(Number);
    return MONTHS[month - 1] ? `${MONTHS[month - 1]} ${year}` : key;
  });
  return names.length ? names.join(', ') : 'a previous trip';
};

/** Overview card for a driver frozen over unpaid commission (server: commissionFreezeService). */
export const FrozenNotice = ({ profile, onPay, className = '' }) => {
  if (!profile?.commissionFrozenAt) return null;
  return (
    <section role="alert" className={`rounded-[18px] bg-white p-5 shadow-card lg:flex lg:items-center lg:gap-6 ${className}`}>
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span className="grid h-11 w-11 flex-shrink-0 place-items-center rounded-[13px] bg-[#fdecec] text-[#be123c]">
          <Lock className="h-5 w-5" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[16px] font-extrabold text-ink">Your account is frozen</h2>
          <p className="mt-0.5 text-[13px] font-bold text-[#be123c]">Unpaid commission: {formatPeriods(profile.commissionFrozenPeriods)}</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
            Until you pay and upload the slip, you can&apos;t send quotes or messages, travellers can&apos;t book you, and your profile is hidden.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onPay}
        className="mt-4 w-full flex-shrink-0 rounded-xl bg-brand px-5 py-3 text-[14px] font-bold text-white transition hover:bg-brand-dark lg:mt-0 lg:w-auto"
      >
        Pay commission
      </button>
    </section>
  );
};

export default FrozenNotice;
