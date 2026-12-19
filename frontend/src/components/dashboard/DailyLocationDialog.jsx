import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, LocateFixed, X } from 'lucide-react';
import LocationSelect from '../LocationSelect.jsx';
import { getDeviceLocation } from '../../lib/deviceLocation.js';
import { updateProfile } from '../../services/profileApi.js';

const SRI_LANKA_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const dayInSriLanka = (time) => new Date(time + SRI_LANKA_OFFSET_MS).toISOString().slice(0, 10);
const seenKey = (profile) => `driver-location-prompt:${profile.email || profile.name || 'driver'}`;

/** Ask once a day, unless the location was already updated today or the account is frozen. */
const shouldAsk = (profile) => {
  if (!profile || profile.commissionFrozenAt) return false;
  const today = dayInSriLanka(Date.now());
  const updatedAt = Date.parse(profile.driverLocation?.updatedAt || '');
  if (updatedAt && dayInSriLanka(updatedAt) === today) return false;
  try {
    return window.localStorage.getItem(seenKey(profile)) !== today;
  } catch {
    return false;
  }
};

/**
 * "Where are you today?" on the first visit each day. The driver shares their device
 * location or picks a town; the server works out the map pin and its name.
 */
export const DailyLocationDialog = ({ profile, onSaved }) => {
  const [open, setOpen] = useState(false);
  const [town, setTown] = useState('');
  const [saving, setSaving] = useState('');
  const dialogRef = useRef(null);

  const current = profile?.driverLocation?.label?.trim();

  useEffect(() => {
    if (shouldAsk(profile)) setOpen(true);
  }, [profile]);

  useEffect(() => {
    if (open) dialogRef.current?.focus();
  }, [open]);

  if (!open) return null;

  const close = () => {
    try {
      window.localStorage.setItem(seenKey(profile), dayInSriLanka(Date.now()));
    } catch {
      // Private browsing: the dialog simply asks again next time.
    }
    setOpen(false);
  };

  const save = async (choice, getFields, message) => {
    setSaving(choice);
    try {
      const payload = new FormData();
      Object.entries(await getFields()).forEach(([key, value]) => payload.append(key, value));
      await updateProfile(payload);
      toast.success(message);
      close();
      onSaved?.();
    } catch (error) {
      toast.error(error?.message || 'Could not update your location. Try again.');
    } finally {
      setSaving('');
    }
  };

  const shareDevice = async () => {
    const { latitude, longitude } = await getDeviceLocation();
    return { currentLatitude: latitude, currentLongitude: longitude, shareLiveLocation: 'true' };
  };

  const updated = 'Your location is updated for today.';
  const busy = Boolean(saving);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 sm:items-center sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="daily-location-title"
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !busy) close();
        }}
        className="max-h-full w-full max-w-[440px] overflow-y-auto rounded-t-[24px] bg-white p-5 shadow-2xl outline-none sm:rounded-[24px] sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="daily-location-title" className="text-[19px] font-extrabold text-ink">Where are you today?</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              Travellers see this on the live map, so they can find drivers near them.
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={busy}
            aria-label="Close"
            className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-xl bg-canvas text-ink transition hover:bg-line disabled:opacity-60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => save('device', shareDevice, updated)}
          disabled={busy}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-[14px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
        >
          {saving === 'device' ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
          Use my current location
        </button>
        {current ? (
          <button
            type="button"
            onClick={() => save('same', () => ({ currentLocationLabel: current, shareLiveLocation: 'true' }), updated)}
            disabled={busy}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-line bg-white py-3 text-[14px] font-bold text-ink transition hover:bg-canvas disabled:opacity-60"
          >
            {saving === 'same' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Same as before: {current}
          </button>
        ) : null}

        <label htmlFor="daily-location-town" className="mt-5 block text-[12.5px] font-bold text-ink">Or choose your town</label>
        <div className="mt-1.5 flex gap-2">
          <LocationSelect
            id="daily-location-town"
            name="currentTown"
            value={town}
            onChange={setTown}
            disabled={busy}
            className="min-w-0 flex-1 rounded-xl border-[1.5px] border-line bg-white px-3 py-2.5 text-[14px] text-ink outline-none focus:border-brand"
          />
          <button
            type="button"
            onClick={() => save('town', () => ({ currentTown: town, shareLiveLocation: 'true' }), updated)}
            disabled={busy || !town}
            className="flex items-center gap-2 rounded-xl bg-ink px-5 text-[14px] font-bold text-white transition disabled:opacity-40"
          >
            {saving === 'town' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Save
          </button>
        </div>

        <button
          type="button"
          onClick={() => save('off', () => ({ shareLiveLocation: 'false' }), "You're hidden from the live map for now.")}
          disabled={busy}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-[13.5px] font-bold text-muted transition hover:text-ink disabled:opacity-60"
        >
          {saving === 'off' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          I&apos;m not available today
        </button>
      </div>
    </div>
  );
};
