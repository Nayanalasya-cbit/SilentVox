import { useSearchParams } from "react-router-dom";
import VideoGrid from "../components/video/VideoGrid";
import usePaginatedList from "../hooks/usePaginatedList";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { videoApi } from "../api/services";
import { useAuth } from "../context/AuthContext";

const SORTS = [
  { value: "latest", label: "Latest" },
  { value: "popular", label: "Most viewed" },
];

export default function HomePage() {
  useDocumentTitle("");
  const { user } = useAuth();
  // The sort lives in the URL (?sort=popular) so it survives refresh and can be shared.
  const [params, setParams] = useSearchParams();
  const sort = params.get("sort") === "popular" ? "popular" : "latest";
  const list = usePaginatedList((page) => videoApi.list({ page, sort }), [sort]);

  return (
    <div className="page">
      <div className="chips" role="tablist" aria-label="Sort videos">
        {SORTS.map((s) => (
          <button
            key={s.value}
            role="tab"
            aria-selected={sort === s.value}
            className={`chip${sort === s.value ? " chip--active" : ""}`}
            onClick={() => setParams(s.value === "latest" ? {} : { sort: s.value })}
          >
            {s.label}
          </button>
        ))}
      </div>
      <VideoGrid
        list={list}
        empty={{
          title: "No videos yet",
          message: "Be the first to share something on SilentVox.",
          action: { to: user ? "/upload" : "/register", label: user ? "Upload a video" : "Create an account" },
        }}
      />
    </div>
  );
}
