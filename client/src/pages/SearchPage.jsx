import { useSearchParams } from "react-router-dom";
import VideoListItem from "../components/video/VideoListItem";
import { EmptyState, ErrorState, Spinner } from "../components/ui/States";
import usePaginatedList from "../hooks/usePaginatedList";
import useInfiniteScroll from "../hooks/useInfiniteScroll";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { videoApi } from "../api/services";

export default function SearchPage() {
  const [params] = useSearchParams();
  const q = (params.get("q") || "").trim();
  useDocumentTitle(q ? `${q} - Search` : "Search");

  const list = usePaginatedList(
    (page) => (q ? videoApi.search({ q, page }) : Promise.resolve({ videos: [], pagination: { hasMore: false, total: 0 } })),
    [q]
  );
  const sentinel = useInfiniteScroll(list.loadMore, list.hasMore && !list.loadingMore && !list.error);

  if (!q) return <EmptyState icon="search" title="Search SilentVox" message="Type in the search bar to find videos by title, description or tag." />;

  return (
    <div className="page page--narrow">
      <h1 className="page-title">
        Results for <q>{q}</q>
      </h1>
      {list.loading ? (
        <Spinner label="Searching" />
      ) : list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.items.length === 0 ? (
        <EmptyState icon="search" title="No matching videos" message="Try fewer words, or check the spelling." />
      ) : (
        <>
          <p className="page-subtitle">
            {list.total} {list.total === 1 ? "video" : "videos"}
          </p>
          <div className="video-rows">
            {list.items.map((v) => (
              <VideoListItem key={v._id} video={v} />
            ))}
          </div>
          <div ref={sentinel} className="grid-footer">
            {list.loadingMore && <Spinner />}
          </div>
        </>
      )}
    </div>
  );
}
