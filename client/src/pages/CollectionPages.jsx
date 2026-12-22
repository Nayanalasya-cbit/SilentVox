import VideoGrid from "../components/video/VideoGrid";
import usePaginatedList from "../hooks/usePaginatedList";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { videoApi } from "../api/services";

export function LikedPage() {
  useDocumentTitle("Liked videos");
  const list = usePaginatedList((page) => videoApi.liked({ page }), []);
  return (
    <div className="page">
      <h1 className="page-title">Liked videos</h1>
      <VideoGrid list={list} empty={{ icon: "liked", title: "No liked videos yet", message: "Videos you like will be saved here.", action: { to: "/", label: "Browse videos" } }} />
    </div>
  );
}

export function SubscriptionsPage() {
  useDocumentTitle("Subscriptions");
  const list = usePaginatedList((page) => videoApi.subscriptions({ page }), []);
  return (
    <div className="page">
      <h1 className="page-title">Subscriptions</h1>
      <VideoGrid list={list} empty={{ icon: "subscriptions", title: "Nothing here yet", message: "Subscribe to creators and their new videos will show up here.", action: { to: "/", label: "Find creators" } }} />
    </div>
  );
}
