import { useState } from "react";
import { Link } from "react-router-dom";
import Thumbnail from "../components/video/Thumbnail";
import Icon from "../components/ui/Icon";
import Modal from "../components/ui/Modal";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { EmptyState, ErrorState, Spinner } from "../components/ui/States";
import usePaginatedList from "../hooks/usePaginatedList";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { videoApi } from "../api/services";
import { getErrorMessage, getFieldErrors } from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatCount, formatDate } from "../utils/format";

function EditVideoModal({ video, onClose, onSaved }) {
  const [title, setTitle] = useState(video.title);
  const [description, setDescription] = useState(video.description || "");
  const [tags, setTags] = useState((video.tags || []).join(", "));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return setErrors({ title: "Add a title." });
    setBusy(true);
    try {
      const updated = await videoApi.update(video._id, { title: title.trim(), description: description.trim(), tags });
      onSaved(updated);
      toast.success("Changes saved");
      onClose();
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title="Edit video details" onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        <label className="field">
          <span className="field__label">Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} aria-invalid={Boolean(errors.title)} />
          {errors.title && <span className="field__error">{errors.title}</span>}
        </label>
        <label className="field">
          <span className="field__label">Description</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} rows={5} />
        </label>
        <label className="field">
          <span className="field__label">Tags</span>
          <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="react, tutorial" />
        </label>
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--primary" disabled={busy}>
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// "My videos": the creator's dashboard with stats, edit and delete.
export default function StudioPage() {
  useDocumentTitle("My videos");
  const toast = useToast();
  const list = usePaginatedList((page) => videoApi.mine({ page, limit: 20 }), []);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await videoApi.remove(deleting._id);
      list.setItems((items) => items.filter((v) => v._id !== deleting._id));
      list.setTotal((t) => t - 1);
      toast.success("Video deleted");
      setDeleting(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const totals = list.items.reduce(
    (acc, v) => ({ views: acc.views + v.views, likes: acc.likes + v.likesCount, comments: acc.comments + v.commentsCount }),
    { views: 0, likes: 0, comments: 0 }
  );

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">My videos</h1>
        <Link to="/upload" className="btn btn--primary">
          <Icon name="upload" size={18} /> Upload
        </Link>
      </div>

      {list.loading ? (
        <Spinner />
      ) : list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.items.length === 0 ? (
        <EmptyState icon="studio" title="No videos yet" message="Videos you upload will show up here, with their views, likes and comments." action={{ to: "/upload", label: "Upload your first video" }} />
      ) : (
        <>
          <dl className="stat-row">
            <div><dt>Videos</dt><dd>{formatCount(list.total)}</dd></div>
            <div><dt>Views</dt><dd>{formatCount(totals.views)}</dd></div>
            <div><dt>Likes</dt><dd>{formatCount(totals.likes)}</dd></div>
            <div><dt>Comments</dt><dd>{formatCount(totals.comments)}</dd></div>
          </dl>

          <div className="studio-table" role="table" aria-label="Your videos">
            <div className="studio-row studio-row--head" role="row">
              <span role="columnheader">Video</span>
              <span role="columnheader">Date</span>
              <span role="columnheader">Views</span>
              <span role="columnheader">Likes</span>
              <span role="columnheader">Comments</span>
              <span role="columnheader"><span className="sr-only">Actions</span></span>
            </div>
            {list.items.map((v) => (
              <div className="studio-row" role="row" key={v._id}>
                <div className="studio-row__video" role="cell">
                  <Link to={`/watch/${v._id}`} className="studio-row__thumb" tabIndex={-1} aria-hidden="true">
                    <Thumbnail video={v} />
                  </Link>
                  <div>
                    <Link to={`/watch/${v._id}`} className="studio-row__title">{v.title}</Link>
                    <p className="studio-row__desc">{v.description || "No description"}</p>
                  </div>
                </div>
                <span role="cell" data-label="Date">{formatDate(v.createdAt)}</span>
                <span role="cell" data-label="Views">{formatCount(v.views)}</span>
                <span role="cell" data-label="Likes">{formatCount(v.likesCount)}</span>
                <span role="cell" data-label="Comments">{formatCount(v.commentsCount)}</span>
                <span role="cell" className="studio-row__actions">
                  <button className="icon-btn" onClick={() => setEditing(v)} aria-label={`Edit ${v.title}`}>
                    <Icon name="edit" size={20} />
                  </button>
                  <button className="icon-btn icon-btn--danger" onClick={() => setDeleting(v)} aria-label={`Delete ${v.title}`}>
                    <Icon name="trash" size={20} />
                  </button>
                </span>
              </div>
            ))}
          </div>
          {list.hasMore && (
            <button className="btn btn--ghost" onClick={list.loadMore} disabled={list.loadingMore}>
              {list.loadingMore ? "Loading…" : "Load more"}
            </button>
          )}
        </>
      )}

      {editing && (
        <EditVideoModal
          video={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => list.setItems((items) => items.map((v) => (v._id === updated._id ? updated : v)))}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this video?"
          message={`"${deleting.title}" and its likes and comments will be removed permanently. This can't be undone.`}
          confirmLabel="Delete video"
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
