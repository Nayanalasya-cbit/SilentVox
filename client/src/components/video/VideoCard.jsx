import { Link } from "react-router-dom";
import Avatar from "../ui/Avatar";
import Thumbnail from "./Thumbnail";
import { formatViews, timeAgo } from "../../utils/format";

export default function VideoCard({ video, showChannel = true }) {
  const creator = video.uploadedBy;
  return (
    <article className="video-card">
      <Link to={`/watch/${video._id}`} className="video-card__thumb-link" aria-label={video.title}>
        <Thumbnail video={video} />
      </Link>
      <div className="video-card__body">
        {showChannel && creator && (
          <Link to={`/channel/${creator._id}`} className="video-card__avatar" aria-label={creator.name}>
            <Avatar name={creator.name} size={36} />
          </Link>
        )}
        <div className="video-card__text">
          <h3 className="video-card__title">
            <Link to={`/watch/${video._id}`}>{video.title}</Link>
          </h3>
          {showChannel && creator && (
            <Link to={`/channel/${creator._id}`} className="video-card__channel">
              {creator.name}
            </Link>
          )}
          <p className="video-card__meta">
            {formatViews(video.views)}, {timeAgo(video.createdAt)}
          </p>
        </div>
      </div>
    </article>
  );
}
