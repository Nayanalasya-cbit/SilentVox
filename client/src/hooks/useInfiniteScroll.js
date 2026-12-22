import { useEffect, useLayoutEffect, useRef } from "react";

// Calls onReachEnd when the returned ref'd element scrolls into view.
// IntersectionObserver is cheaper than listening to every scroll event.
export default function useInfiniteScroll(onReachEnd, enabled) {
  const ref = useRef(null);
  const callback = useRef(onReachEnd);
  useLayoutEffect(() => {
    callback.current = onReachEnd;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const observer = new IntersectionObserver(
      (entries) => entries[0].isIntersecting && callback.current(),
      { rootMargin: "400px" } // start loading a bit before the user hits the bottom
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled]);

  return ref;
}
