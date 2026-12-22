import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Avatar from "../components/ui/Avatar";
import Modal from "../components/ui/Modal";
import VideoGrid from "../components/video/VideoGrid";
import SubscribeButton from "../components/social/SubscribeButton";
import { EmptyState, ErrorState, Spinner } from "../components/ui/States";
import usePaginatedList from "../hooks/usePaginatedList";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { userApi } from "../api/services";
import { getErrorMessage, getFieldErrors } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatCount, formatDate } from "../utils/format";

function EditProfileModal({ user, onClose, onSaved }) {
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio || "");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setErrors({ name: "Name is required" });
    setBusy(true);
    try {
      const updated = await userApi.updateMe({ name: name.trim(), bio: bio.trim() });
      onSaved(updated);
      toast.success("Profile saved");
      onClose();
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Edit profile" onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        <label className="field">
          <span className="field__label">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} aria-invalid={Boolean(errors.name)} />
          {errors.name && <span className="field__error">{errors.name}</span>}
        </label>
        <label className="field">
          <span className="field__label">About</span>
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} rows={4} placeholder="Tell viewers what your channel is about" />
          <span className="field__hint">{300 - bio.length} characters left</span>
        </label>
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--primary" disabled={busy}>
            {busy ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function ChannelPage() {
  const { id } = useParams();
  const { user, setUser, initializing } = useAuth();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [sort, setSort] = useState("latest");
  const list = usePaginatedList((page) => userApi.videos(id, { page, sort }), [id, sort]);

  useDocumentTitle(profile?.user.name || "Channel");

  useEffect(() => {
    if (initializing) return;
    setProfile(null);
    setError(null);
    userApi.profile(id).then(setProfile).catch(setError);
  }, [id, user?._id, initializing]);

  if (error) {
    return error.response?.status === 404 || error.response?.status === 400 ? (
      <EmptyState icon="user" title="Channel not found" action={{ to: "/", label: "Go to home" }} />
    ) : (
      <ErrorState message={getErrorMessage(error)} />
    );
  }
  if (!profile) return <Spinner label="Loading channel" />;

  const { user: channel, stats, isOwnProfile } = profile;

  return (
    <div className="page">
      <header className="channel-head">
        <Avatar name={channel.name} size={88} />
        <div className="channel-head__text">
          <h1>{channel.name}</h1>
          <p className="channel-head__stats">
            {formatCount(channel.subscribersCount)} subscribers, {stats.videosCount} videos, {formatCount(stats.totalViews)} views
          </p>
          {channel.bio && <p className="channel-head__bio">{channel.bio}</p>}
          <p className="hint">Joined {formatDate(channel.createdAt)}</p>
        </div>
        <div className="channel-head__actions">
          {isOwnProfile ? (
            <button className="btn btn--ghost" onClick={() => setEditing(true)}>
              Edit profile
            </button>
          ) : (
            <SubscribeButton
              key={channel._id}
              channelId={channel._id}
              initialSubscribed={profile.isSubscribed}
              onChange={(r) => setProfile((p) => ({ ...p, user: { ...p.user, subscribersCount: r.subscribersCount } }))}
            />
          )}
        </div>
      </header>

      <div className="chips" role="tablist" aria-label="Sort channel videos">
        {[
          ["latest", "Latest"],
          ["popular", "Most viewed"],
        ].map(([value, label]) => (
          <button key={value} role="tab" aria-selected={sort === value} className={`chip${sort === value ? " chip--active" : ""}`} onClick={() => setSort(value)}>
            {label}
          </button>
        ))}
      </div>

      <VideoGrid
        list={list}
        showChannel={false}
        empty={
          isOwnProfile
            ? { title: "You haven't uploaded anything yet", message: "Your videos will appear here.", action: { to: "/upload", label: "Upload a video" } }
            : { title: "No videos yet", message: `${channel.name} hasn't uploaded any videos.` }
        }
      />

      {editing && (
        <EditProfileModal
          user={{ ...channel }}
          onClose={() => setEditing(false)}
          onSaved={(u) => {
            setProfile((p) => ({ ...p, user: { ...p.user, name: u.name, bio: u.bio } }));
            setUser(u);
          }}
        />
      )}
    </div>
  );
}
