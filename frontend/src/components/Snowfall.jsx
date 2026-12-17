import { useEffect, useState } from 'react';
import { holidayAnimationsOn } from '../lib/season.js';

// Seasonal snowfall behind the homepage hero, 1 December to 6 January (see
// lib/season.js). Pure CSS animation (.snowflake in index.css); rendered after
// mount so server and client HTML match, and skipped for reduced motion.
// The hero is pale mint to white, so the six-armed crystals are tinted blue
// to stay visible, and each turns slowly as it falls.
const makeFlakes = (count) =>
  Array.from({ length: count }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    size: 12 + Math.random() * 14,
    duration: 10 + Math.random() * 10,
    delay: -Math.random() * 20,
    drift: (Math.random() - 0.5) * 90,
    spin: (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 240),
    opacity: 0.7 + Math.random() * 0.3,
  }));

const Crystal = () => (
  <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" />
    <path d="M12 5.5 9.8 3.6M12 5.5l2.2-1.9M12 18.5l-2.2 1.9M12 18.5l2.2 1.9" />
    <path d="M6.4 8.9 5.8 6.1M6.4 8.9l-2.7.9M17.6 15.1l.6 2.8M17.6 15.1l2.7-.9" />
    <path d="M6.4 15.1l-2.7-.9M6.4 15.1l-.6 2.8M17.6 8.9l2.7.9M17.6 8.9l.6-2.8" />
  </svg>
);

export const Snowfall = () => {
  const [flakes, setFlakes] = useState([]);

  useEffect(() => {
    if (!holidayAnimationsOn()) return;
    setFlakes(makeFlakes(window.innerWidth < 640 ? 22 : 42));
  }, []);

  if (!flakes.length) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {flakes.map((f) => (
        <span
          key={f.id}
          className="snowflake"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            '--snow-drift': `${f.drift}px`,
            '--snow-spin': `${f.spin}deg`,
          }}
        >
          <Crystal />
        </span>
      ))}
    </div>
  );
};
