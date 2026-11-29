import { useEffect, useState } from 'preact/hooks';

type ChartsModule = typeof import('./charts');

let cached: ChartsModule | null = null;

/** Charts live in their own chunk and load on first use. */
export function useLazyCharts(): ChartsModule | null {
  const [mod, setMod] = useState<ChartsModule | null>(cached);
  useEffect(() => {
    if (cached) return;
    import('./charts').then((m) => {
      cached = m;
      setMod(m);
    });
  }, []);
  return mod;
}
