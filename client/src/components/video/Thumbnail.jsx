import { useState } from "react";
import { formatDuration } from "../../utils/format";

// Uses the thumbnail image when there is one. Otherwise (local storage, or the
// image failed) it shows the video's own first frame: preload="metadata"
// downloads only the start of the file, not the whole video.
export default function Thumbnail({ video }) {
  const [imageFailed, setImageFailed] = useState(false);
  const useImage = video.thumbnailUrl && !imageFailed;

  return (
    <div className="thumb">
      {useImage ? (
        <img src={video.thumbnailUrl} alt="" loading="lazy" onError={() => setImageFailed(true)} />
      ) : (
        <video src={`${video.videoUrl}#t=1`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden="true" />
      )}
      {video.duration > 0 && <span className="thumb__duration">{formatDuration(video.duration)}</span>}
    </div>
  );
}
