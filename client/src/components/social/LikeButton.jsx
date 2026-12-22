import { useState } from "react";
import Icon from "../ui/Icon";
import { videoApi } from "../../api/services";
import { getErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { formatCount } from "../../utils/format";
import useRequireLogin from "./useRequireLogin";

// Optimistic update: the button changes instantly, then the request is sent.
// If the request fails we roll back to the previous state and show an error.
export default function LikeButton({ videoId, initialLiked, initialCount }) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const requireLogin = useRequireLogin();

  const toggle = async () => {
    if (!requireLogin() || busy) return;
    const previous = { liked, count };
    setLiked(!liked);
    setCount(count + (liked ? -1 : 1));
    setBusy(true);
    try {
      const res = liked ? await videoApi.unlike(videoId) : await videoApi.like(videoId);
      setCount(res.likesCount); // trust the server's number
    } catch (err) {
      setLiked(previous.liked);
      setCount(previous.count);
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button className={`pill-btn${liked ? " pill-btn--active" : ""}`} onClick={toggle} aria-pressed={liked}>
      <Icon name="thumb" size={20} filled={liked} />
      <span>{formatCount(count)}</span>
      <span className="sr-only">{liked ? "Remove like" : "Like this video"}</span>
    </button>
  );
}
