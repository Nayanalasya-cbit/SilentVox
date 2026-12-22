import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import VideoPlayer from "../components/video/VideoPlayer";
import VideoListItem from "../components/video/VideoListItem";
import LikeButton from "../components/social/LikeButton";
import SubscribeButton from "../components/social/SubscribeButton";
import CommentSection from "../components/social/CommentSection";
import Avatar from "../components/ui/Avatar";
import { EmptyState, ErrorState, Spinner } from "../components/ui/States";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { videoApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { formatCount, formatDate, formatViews } from "../utils/format";

function Description({ text }) {
  const [expanded, setExpanded] = useState(false);
  if (!text) return null;
  const long = text.length > 220 || text.split("\n").length > 3;
  return (
    <div className={`description${expanded || !long ? " description--open" : ""}`}>
      <p>{text}</p>
      {long && (
        <button className="link-btn" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}

export default function WatchPage() {
  const { id } = useParams();
  const { user, initializing } = useAuth();
  const [data, setData] = useState(null); // { video, isLiked, isSubscribed }
  const [related, setRelated] = useState([]);
  const [error, setError] = useState(null);
  const [subscribers, setSubscribers] = useState(0);
  const [views, setViews] = useState(0);

  useDocumentTitle(data?.video.title || "Watch");

  // Wait for the login check, so isLiked/isSubscribed reflect the logged-in user.
  useEffect(() => {
    if (initializing) return;
    let cancelled = false;
    setData(null);
    setError(null);
    videoApi
      .get(id)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setSubscribers(res.video.uploadedBy?.subscribersCount || 0);
        setViews(res.video.views);
      })
      .catch((err) => !cancelled && setError(err));
    videoApi.related(id).then((v) => !cancelled && setRelated(v)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [id, user?._id, initializing]);

  // Count a view once per page visit, when playback actually starts.
  const countView = () => videoApi.addView(id).then((r) => setViews(r.views)).catch(() => {});

  if (error) {
    return error.response?.status === 404 || error.response?.status === 400 ? (
      <EmptyState icon="film" title="Video not found" message="It may have been deleted by its creator." action={{ to: "/", label: "Go to home" }} />
    ) : (
      <ErrorState message={getErrorMessage(error)} />
    );
  }
  if (!data) return <Spinner label="Loading video" />;

  const { video } = data;
  const creator = video.uploadedBy;
  const isOwner = user && creator && user._id === creator._id;

  return (
    <div className="watch">
      <div className="watch__main">
        <VideoPlayer key={`player-${video._id}`} src={video.videoUrl} poster={video.thumbnailUrl} onFirstPlay={countView} />

        <h1 className="watch__title">{video.title}</h1>

        <div className="watch__bar">
          {creator && (
            <div className="channel-chip">
              <Link to={`/channel/${creator._id}`} aria-label={creator.name}>
                <Avatar name={creator.name} size={42} />
              </Link>
              <div>
                <Link to={`/channel/${creator._id}`} className="channel-chip__name">
                  {creator.name}
                </Link>
                <p className="channel-chip__subs">
                  {formatCount(subscribers)} {subscribers === 1 ? "subscriber" : "subscribers"}
                </p>
              </div>
              {isOwner ? (
                <Link to="/studio" className="btn btn--ghost">
                  Manage videos
                </Link>
              ) : (
                <SubscribeButton
                  key={creator._id}
                  channelId={creator._id}
                  initialSubscribed={data.isSubscribed}
                  onChange={(r) => setSubscribers(r.subscribersCount)}
                />
              )}
            </div>
          )}
          <LikeButton key={`like-${video._id}`} videoId={video._id} initialLiked={data.isLiked} initialCount={video.likesCount} />
        </div>

        <div className="watch__info">
          <p className="watch__stats">
            {formatViews(views)}, uploaded {formatDate(video.createdAt)}
          </p>
          <Description text={video.description} />
          {video.tags?.length > 0 && (
            <ul className="tags" aria-label="Tags">
              {video.tags.map((t) => (
                <li key={t}>
                  <Link to={`/search?q=${encodeURIComponent(t)}`}>#{t}</Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <CommentSection key={`comments-${video._id}`} videoId={video._id} videoOwnerId={creator?._id} initialCount={video.commentsCount} />
      </div>

      <aside className="watch__side" aria-labelledby="up-next">
        <h2 id="up-next" className="section-title">
          Up next
        </h2>
        {related.length === 0 ? (
          <p className="hint">No other videos yet.</p>
        ) : (
          <div className="video-rows">
            {related.map((v) => (
              <VideoListItem key={v._id} video={v} compact />
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
