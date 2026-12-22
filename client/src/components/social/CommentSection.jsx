import { useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../ui/Avatar";
import Icon from "../ui/Icon";
import { Spinner } from "../ui/States";
import { commentApi } from "../../api/services";
import { getErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import usePaginatedList from "../../hooks/usePaginatedList";
import { timeAgo } from "../../utils/format";

const MAX = 1000;

function CommentForm({ initial = "", submitLabel, onSubmit, onCancel, autoFocus }) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const trimmed = text.trim();

  const submit = async (e) => {
    e.preventDefault();
    if (!trimmed || busy) return;
    setBusy(true);
    const ok = await onSubmit(trimmed);
    setBusy(false);
    if (ok && !initial) setText("");
  };

  return (
    <form className="comment-form" onSubmit={submit}>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, MAX))}
        placeholder="Add a comment"
        rows={2}
        aria-label="Comment"
        autoFocus={autoFocus}
      />
      <div className="comment-form__actions">
        <span className="hint">{text.length > MAX - 100 ? `${MAX - text.length} characters left` : ""}</span>
        {onCancel && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button className="btn btn--primary btn--sm" disabled={!trimmed || busy}>
          {busy ? "Posting…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function CommentItem({ comment, canEdit, canDelete, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const author = comment.user;

  return (
    <li className="comment">
      {author ? (
        <Link to={`/channel/${author._id}`} aria-label={author.name}>
          <Avatar name={author.name} size={36} />
        </Link>
      ) : (
        <Avatar name="?" size={36} />
      )}
      <div className="comment__main">
        <p className="comment__head">
          <span className="comment__author">{author?.name || "Deleted user"}</span>
          <span className="comment__time">
            {timeAgo(comment.createdAt)}
            {comment.updatedAt !== comment.createdAt && " (edited)"}
          </span>
        </p>
        {editing ? (
          <CommentForm
            initial={comment.text}
            submitLabel="Save"
            autoFocus
            onCancel={() => setEditing(false)}
            onSubmit={async (text) => {
              const ok = await onUpdate(comment._id, text);
              if (ok) setEditing(false);
              return ok;
            }}
          />
        ) : (
          <p className="comment__text">{comment.text}</p>
        )}
      </div>
      {!editing && (canEdit || canDelete) && (
        <div className="comment__tools">
          {canEdit && (
            <button className="icon-btn icon-btn--sm" onClick={() => setEditing(true)} aria-label="Edit comment">
              <Icon name="edit" size={18} />
            </button>
          )}
          {canDelete && (
            <button className="icon-btn icon-btn--sm" onClick={() => onDelete(comment._id)} aria-label="Delete comment">
              <Icon name="trash" size={18} />
            </button>
          )}
        </div>
      )}
    </li>
  );
}

export default function CommentSection({ videoId, videoOwnerId, initialCount }) {
  const { user } = useAuth();
  const toast = useToast();
  const list = usePaginatedList((page) => commentApi.list(videoId, { page }), [videoId], "comments");
  const [count, setCount] = useState(initialCount);

  const add = async (text) => {
    try {
      const comment = await commentApi.add(videoId, text);
      list.setItems((items) => [comment, ...items]);
      setCount((c) => c + 1);
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    }
  };

  const update = async (id, text) => {
    try {
      const updated = await commentApi.update(id, text);
      list.setItems((items) => items.map((c) => (c._id === id ? updated : c)));
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    }
  };

  const remove = async (id) => {
    try {
      await commentApi.remove(id);
      list.setItems((items) => items.filter((c) => c._id !== id));
      setCount((c) => Math.max(0, c - 1));
      toast.success("Comment deleted");
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <section className="comments" aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="section-title">
        {count} {count === 1 ? "comment" : "comments"}
      </h2>

      {user ? (
        <div className="comment comment--new">
          <Avatar name={user.name} size={36} />
          <div className="comment__main">
            <CommentForm submitLabel="Comment" onSubmit={add} />
          </div>
        </div>
      ) : (
        <p className="comments__signin">
          <Link to="/login" state={{ from: `/watch/${videoId}` }}>
            Sign in
          </Link>{" "}
          to join the conversation.
        </p>
      )}

      {list.loading ? (
        <Spinner label="Loading comments" />
      ) : list.error ? (
        <p className="form-error">
          {list.error}{" "}
          <button className="link-btn" onClick={list.reload}>
            Try again
          </button>
        </p>
      ) : (
        <ul className="comment-list">
          {list.items.map((c) => {
            const isAuthor = Boolean(user && c.user?._id === user._id);
            const isVideoOwner = Boolean(user && videoOwnerId === user._id);
            return (
              <CommentItem
                key={c._id}
                comment={c}
                canEdit={isAuthor}
                canDelete={isAuthor || isVideoOwner}
                onUpdate={update}
                onDelete={remove}
              />
            );
          })}
        </ul>
      )}

      {list.hasMore && !list.loading && (
        <button className="btn btn--ghost" onClick={list.loadMore} disabled={list.loadingMore}>
          {list.loadingMore ? "Loading…" : "Show more comments"}
        </button>
      )}
    </section>
  );
}
