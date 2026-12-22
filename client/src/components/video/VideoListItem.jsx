import { Link } from "react-router-dom";
import Thumbnail from "./Thumbnail";
import { formatViews, timeAgo } from "../../utils/format";

// Horizontal layout: used for search results and the "Up next" column.
export default function VideoListItem({ video, compact = false }) {
  return (
    <article className={`video-row${compact ? " video-row--compact" : ""}`}>
      <Link to={`/watch/${video._id}`} className="video-row__thumb" aria-label={video.title}>
        <Thumbnail video={video} />
      </Link>
      <div className="video-row__text">
        <h3 className="video-row__title">
          <Link to={`/watch/${video._id}`}>{video.title}</Link>
        </h3>
        <p className="video-row__meta">
          {formatViews(video.views)}, {timeAgo(video.createdAt)}
        </p>
        {video.uploadedBy && (
          <Link to={`/channel/${video.uploadedBy._id}`} className="video-row__channel">
            {video.uploadedBy.name}
          </Link>
        )}
        {!compact && video.description && <p className="video-row__desc">{video.description}</p>}
      </div>
    </article>
  );
}
