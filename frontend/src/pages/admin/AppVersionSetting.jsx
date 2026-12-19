import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { fetchSettings as fetchAdminSettings, updateSettings as updateAdminSettings } from '../../services/adminApi.js';

const EMPTY = { android: { min: '', latest: '' }, ios: { min: '', latest: '' } };
const PLATFORMS = [['android', 'Android'], ['ios', 'iPhone']];

// Tells the driver app which version is out, and which versions may no longer be used.
const AppVersionSetting = () => {
  const [saved, setSaved] = useState(null);
  const [versions, setVersions] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchAdminSettings()
      .then((data) => {
        if (cancelled) return;
        const current = data?.settings?.appVersions || EMPTY;
        setSaved(current);
        setVersions(current);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const changed = saved && JSON.stringify(saved) !== JSON.stringify(versions);
  const set = (platform, key, value) => setVersions((prev) => ({ ...prev, [platform]: { ...prev[platform], [key]: value.trim() } }));

  const handleSave = async () => {
    const raised = PLATFORMS.filter(([id]) => versions[id].min && versions[id].min !== saved[id].min);
    if (raised.length && !window.confirm(`${raised.map(([id, name]) => `${name} drivers below version ${versions[id].min}`).join(' and ')} will not be able to use the app until they update. Is the new version already live in the store?`)) return;
    setSaving(true);
    try {
      const response = await updateAdminSettings({ appVersions: versions });
      const next = response?.settings?.appVersions || versions;
      setSaved(next);
      setVersions(next);
      toast.success('App versions updated.');
    } catch (error) {
      toast.error(error.message || 'Unable to update setting.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-wrap items-end justify-between gap-4 rounded-[18px] bg-surface p-5 shadow-card">
      <div className="max-w-md">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted-soft">Driver app</p>
        <b className="text-[15px] text-ink">App versions</b>
        <p className="mt-1 text-[12.5px] text-muted">
          Drivers below the latest version see an &ldquo;Update available&rdquo; message they can close. Drivers below the required version must update before they can continue. Change these only after the new version is live in the store. This works in app version 1.1.0 and later.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-5">
        {PLATFORMS.map(([id, name]) => (
          <div key={id}>
            <b className="text-[12.5px] text-ink">{name}</b>
            <div className="mt-1 flex gap-2">
              {[['latest', 'Latest'], ['min', 'Required']].map(([key, label]) => (
                <label key={key} className="text-[11px] font-bold text-muted-soft">
                  {label}
                  <input
                    value={versions[id]?.[key] || ''}
                    onChange={(event) => set(id, key, event.target.value)}
                    disabled={!saved || saving}
                    placeholder={key === 'min' ? 'None' : '1.1.0'}
                    className="mt-1 block w-20 rounded-lg border border-line bg-surface px-2.5 py-2 text-sm font-semibold text-ink focus:border-ink focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
        <button type="button" disabled={!changed || saving} onClick={handleSave} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-bold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50">
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
};

export default AppVersionSetting;
