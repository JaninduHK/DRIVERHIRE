/** Is app version `a` older than `b`? 1.1 equals 1.1.0. An empty `b` means no rule, so false. */
export const isOlder = (a: string, b?: string | null): boolean => {
  if (!b) return false;
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    const diff = (x[i] || 0) - (y[i] || 0);
    if (diff) return diff < 0;
  }
  return false;
};
