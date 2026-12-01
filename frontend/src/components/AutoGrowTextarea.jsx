import { useEffect, useRef } from 'react';

/**
 * A textarea that grows with its text instead of scrolling inside, up to
 * `maxHeight` px (then it scrolls). Takes the same props as <textarea>.
 */
export const AutoGrowTextarea = ({ value, maxHeight = 520, className = '', style, ...props }) => {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    const border = el.offsetHeight - el.clientHeight;
    const next = el.scrollHeight + border;
    el.style.height = `${Math.min(next, maxHeight)}px`;
    el.style.overflowY = next > maxHeight ? 'auto' : 'hidden';
  }, [value, maxHeight]);

  return <textarea ref={ref} value={value} className={className} style={style} {...props} />;
};

export default AutoGrowTextarea;
