import VideoCard from "./VideoCard";
import { EmptyState, ErrorState, Spinner } from "../ui/States";
import useInfiniteScroll from "../../hooks/useInfiniteScroll";

export function VideoGridSkeleton({ count = 8 }) {
  return (
    <div className="video-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="video-card skeleton-card">
          <div className="skeleton skeleton--thumb" />
          <div className="skeleton skeleton--line" />
          <div className="skeleton skeleton--line skeleton--short" />
        </div>
      ))}
    </div>
  );
}

// Renders any paginated video list (from usePaginatedList) with loading,
// error, empty and infinite-scroll states handled in one place.
export default function VideoGrid({ list, empty, showChannel = true }) {
  const { items, loading, loadingMore, error, hasMore, loadMore, reload } = list;
  const sentinelRef = useInfiniteScroll(loadMore, hasMore && !loading && !loadingMore && !error);

  if (loading) return <VideoGridSkeleton />;
  if (error && items.length === 0) return <ErrorState message={error} onRetry={reload} />;
  if (items.length === 0) return <EmptyState {...empty} />;

  return (
    <>
      <div className="video-grid">
        {items.map((video) => (
          <VideoCard key={video._id} video={video} showChannel={showChannel} />
        ))}
      </div>
      <div ref={sentinelRef} className="grid-footer">
        {loadingMore && <Spinner label="Loading more videos" />}
        {error && items.length > 0 && (
          <button className="btn btn--ghost" onClick={loadMore}>
            Couldn't load more. Try again
          </button>
        )}
      </div>
    </>
  );
}
