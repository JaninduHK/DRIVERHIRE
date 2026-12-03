import { useEffect, useState } from 'react';
import { fetchDriverReviews } from '../services/driverDirectoryApi.js';

const EMPTY_META = { total: 0, averageRating: null, counts: [0, 0, 0, 0, 0] };

// A driver's reviews for their profile, from one endpoint that includes reviews of
// vehicles no longer listed (pending, rejected or deleted), so a traveller's review
// never disappears because the car changed. `seed` lets a route loader pass
// SSR-fetched data to skip the first fetch.
export const useAggregatedDriverReviews = (driverId, seed) => {
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [state, setState] = useState(
    seed
      ? { loading: false, error: '', reviews: seed.reviews || [], meta: seed.meta || EMPTY_META }
      : { loading: Boolean(driverId), error: '', reviews: [], meta: EMPTY_META },
  );

  useEffect(() => {
    let active = true;
    if (!driverId) {
      setState({ loading: false, error: '', reviews: [], meta: EMPTY_META });
      return () => { active = false; };
    }
    if (seed && refreshIndex === 0) return () => { active = false; };
    (async () => {
      setState((prev) => ({ ...prev, loading: prev.reviews.length === 0, error: '' }));
      try {
        const response = await fetchDriverReviews(driverId);
        if (!active) return;
        setState({
          loading: false,
          error: '',
          reviews: Array.isArray(response?.reviews) ? response.reviews : [],
          meta: response?.meta || EMPTY_META,
        });
      } catch (error) {
        if (active) setState((prev) => ({ loading: false, error: prev.reviews.length ? '' : (error?.message || 'Unable to load reviews.'), reviews: prev.reviews, meta: prev.meta }));
      }
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverId, refreshIndex]);

  return { ...state, reload: () => setRefreshIndex((p) => p + 1) };
};
