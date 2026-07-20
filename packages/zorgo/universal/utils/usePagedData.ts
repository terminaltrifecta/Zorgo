"use client";

import { useEffect, useRef, useState } from "react";
import type { PagedResult } from "../metricSchemas";

const EMPTY = <T,>(): PagedResult<T> => ({ rows: [], total: 0, page: 1, pageSize: 20 });

/**
 * Server-paginated data fetcher with next-page prefetch.
 *
 * @param fetcher  Called with the target page number; must return a PagedResult.
 * @param deps     Resets to page 1 and clears the prefetch cache when any value changes.
 */
export function usePagedData<T>(
  fetcher: (page: number) => Promise<PagedResult<T>>,
  deps: readonly unknown[],
) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PagedResult<T>>(EMPTY);
  const [loading, setLoading] = useState(true);
  const cache = useRef(new Map<number, PagedResult<T>>());
  // Stable ref so the fetch effect doesn't re-run when fetcher identity changes.
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  // Reset on dep change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    setPage(1);
    cache.current.clear();
  }, deps);

  useEffect(() => {
    let cancelled = false;

    const load = (p: number): Promise<PagedResult<T>> =>
      fetcherRef.current(p).then((d) => {
        cache.current.set(p, d);
        return d;
      });

    const cached = cache.current.get(page);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
      load(page)
        .then((d) => {
          if (cancelled) return;
          setData(d);
          // Prefetch next page if there is one.
          if (d.total > page * d.pageSize && !cache.current.has(page + 1)) {
            load(page + 1).catch(() => {});
          }
        })
        .catch(() => { if (!cancelled) setData(EMPTY()); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }

    return () => { cancelled = true; };
  }, [page, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps

  return { data, loading, page, setPage };
}
