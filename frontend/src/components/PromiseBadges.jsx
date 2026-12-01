import { Check } from 'lucide-react';

/**
 * The "Free to request · No booking fee · Pay the driver directly" line as three
 * ticked items. `text` is the translated line; its parts are split on
 * " · " so every language keeps working without new messages.
 */
export const PromiseBadges = ({ text, align = 'center', className = '' }) => {
  const parts = String(text || '').split(/\s*·\s*/).filter(Boolean);
  if (parts.length === 0) return null;
  return (
    <ul className={`m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 ${align === 'center' ? 'justify-center' : 'justify-start'} ${className}`}>
      {parts.map((part) => (
        <li key={part} className="inline-flex items-center gap-1.5 text-[12.5px] font-bold leading-tight text-ink-soft">
          <Check className="h-4 w-4 flex-none text-brand" strokeWidth={3} aria-hidden="true" />
          {part}
        </li>
      ))}
    </ul>
  );
};

export default PromiseBadges;
