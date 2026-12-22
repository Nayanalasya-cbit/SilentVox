import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getErrorMessage } from "../api/client";

/**
 * Loads a paginated list from the API and supports "load more".
 *
 * fetchPage(page) must return { <key>: [...], pagination: { hasMore } }.
 * `deps` works like useEffect deps: when they change, the list restarts at page 1.
 */
export default function usePaginatedList(fetchPage, deps, key = "videos") {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  // Every load gets an id; responses from an older load (e.g. the user typed
  // a new search before the old one finished) are ignored. This avoids a
  // classic race condition where stale results overwrite fresh ones.
  const requestId = useRef(0);
  // Always call the latest fetchPage without restarting the list on every render.
  const fetchRef = useRef(fetchPage);
  useLayoutEffect(() => {
    fetchRef.current = fetchPage;
  });

  const load = useCallback(async (pageToLoad) => {
    const id = ++requestId.current;
    if (pageToLoad === 1) setLoading(true);
    else setLoadingMore(true);
    setError("");
    try {
      const data = await fetchRef.current(pageToLoad);
      if (id !== requestId.current) return;
      setItems((prev) => (pageToLoad === 1 ? data[key] : [...prev, ...data[key]]));
      setHasMore(Boolean(data.pagination?.hasMore));
      setTotal(data.pagination?.total ?? data[key].length);
      setPage(pageToLoad);
    } catch (err) {
      if (id === requestId.current) setError(getErrorMessage(err));
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [key]);

  useEffect(() => {
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const loadMore = useCallback(() => {
    if (hasMore && !loading && !loadingMore) load(page + 1);
  }, [hasMore, loading, loadingMore, load, page]);

  const reload = useCallback(() => load(1), [load]);

  return { items, setItems, total, setTotal, hasMore, loading, loadingMore, error, loadMore, reload };
}
