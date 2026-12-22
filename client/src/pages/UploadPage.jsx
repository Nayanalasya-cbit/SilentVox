import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../components/ui/Icon";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { videoApi } from "../api/services";
import { getErrorMessage, getFieldErrors } from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatBytes } from "../utils/format";

// Same rules as the backend. Checking here gives instant feedback;
// the backend still checks again, because the browser can be bypassed.
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/x-matroska", "video/ogg"];
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_VIDEO_MB = 300;
const MAX_IMAGE_MB = 5;

const validateVideo = (file) => {
  if (!VIDEO_TYPES.includes(file.type)) return "Choose an MP4, WebM, MOV, MKV or OGG video.";
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) return `This file is ${formatBytes(file.size)}. The limit is ${MAX_VIDEO_MB} MB.`;
  return "";
};

export default function UploadPage() {
  useDocumentTitle("Upload");
  const navigate = useNavigate();
  const toast = useToast();

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [thumb, setThumb] = useState(null);
  const [thumbPreview, setThumbPreview] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [errors, setErrors] = useState({});
  const [progress, setProgress] = useState(null); // null = not uploading
  const [dragging, setDragging] = useState(false);
  const abortRef = useRef(null);
  const fileInput = useRef(null);

  // URL.createObjectURL makes a temporary local URL so the user can preview
  // the file before uploading; it must be released to free memory.
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(() => () => thumbPreview && URL.revokeObjectURL(thumbPreview), [thumbPreview]);

  // Warn before closing the tab in the middle of an upload.
  useEffect(() => {
    if (progress === null) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [progress]);

  const pickVideo = (picked) => {
    if (!picked) return;
    const problem = validateVideo(picked);
    if (problem) return setErrors((e) => ({ ...e, video: problem }));
    setErrors((e) => ({ ...e, video: "" }));
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
    if (!title) setTitle(picked.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 100));
  };

  const pickThumb = (picked) => {
    if (!picked) return;
    if (!IMAGE_TYPES.includes(picked.type) || picked.size > MAX_IMAGE_MB * 1024 * 1024) {
      return setErrors((e) => ({ ...e, thumbnail: `Thumbnail must be a JPG, PNG or WebP under ${MAX_IMAGE_MB} MB.` }));
    }
    setErrors((e) => ({ ...e, thumbnail: "" }));
    setThumb(picked);
    setThumbPreview(URL.createObjectURL(picked));
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!file) found.video = "Choose a video to upload.";
    if (!title.trim()) found.title = "Add a title.";
    if (Object.keys(found).length) return setErrors(found);

    // FormData = multipart/form-data body: text fields + binary files together.
    const form = new FormData();
    form.append("video", file);
    if (thumb) form.append("thumbnail", thumb);
    form.append("title", title.trim());
    form.append("description", description.trim());
    form.append("tags", tags);

    abortRef.current = new AbortController();
    setProgress(0);
    try {
      const video = await videoApi.upload(form, { onProgress: setProgress, signal: abortRef.current.signal });
      toast.success("Video published");
      navigate(`/watch/${video._id}`);
    } catch (err) {
      setProgress(null);
      if (err.code === "ERR_CANCELED") return toast.info("Upload cancelled");
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    }
  };

  const uploading = progress !== null;

  return (
    <div className="page page--narrow">
      <h1 className="page-title">Upload a video</h1>
      <form className="upload" onSubmit={submit} noValidate>
        {file ? (
          <div className="upload__preview">
            <video src={preview} controls muted playsInline />
            <div className="upload__file">
              <span>
                {file.name} <span className="hint">({formatBytes(file.size)})</span>
              </span>
              {!uploading && (
                <button type="button" className="link-btn" onClick={() => { setFile(null); setPreview(""); }}>
                  Choose a different file
                </button>
              )}
            </div>
          </div>
        ) : (
          <div
            className={`dropzone${dragging ? " dropzone--active" : ""}${errors.video ? " dropzone--error" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pickVideo(e.dataTransfer.files[0]);
            }}
          >
            <Icon name="upload" size={40} />
            <p className="dropzone__title">Drag a video here</p>
            <p className="hint">MP4, WebM, MOV, MKV or OGG, up to {MAX_VIDEO_MB} MB</p>
            <button type="button" className="btn btn--primary" onClick={() => fileInput.current.click()}>
              Choose file
            </button>
            <input ref={fileInput} type="file" accept={VIDEO_TYPES.join(",")} hidden onChange={(e) => pickVideo(e.target.files[0])} />
          </div>
        )}
        {errors.video && <p className="field__error">{errors.video}</p>}

        <label className="field">
          <span className="field__label">Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} disabled={uploading} aria-invalid={Boolean(errors.title)} placeholder="What's this video about?" />
          <span className="field__hint">{title.length}/100</span>
          {errors.title && <span className="field__error">{errors.title}</span>}
        </label>

        <label className="field">
          <span className="field__label">Description</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} rows={5} disabled={uploading} placeholder="Tell viewers more (optional)" />
        </label>

        <label className="field">
          <span className="field__label">Tags</span>
          <input value={tags} onChange={(e) => setTags(e.target.value)} disabled={uploading} placeholder="react, tutorial, coding" />
          <span className="field__hint">Separate with commas. Tags help people find your video and power "Up next".</span>
        </label>

        <div className="field">
          <span className="field__label">Thumbnail</span>
          <div className="thumb-picker">
            {thumbPreview ? <img src={thumbPreview} alt="Selected thumbnail" /> : <div className="thumb-picker__empty">Auto</div>}
            <div>
              <label className="btn btn--ghost btn--sm">
                {thumb ? "Change image" : "Upload image"}
                <input type="file" accept={IMAGE_TYPES.join(",")} hidden disabled={uploading} onChange={(e) => pickThumb(e.target.files[0])} />
              </label>
              <p className="field__hint">Optional. Without one, a frame from the video is used.</p>
            </div>
          </div>
          {errors.thumbnail && <span className="field__error">{errors.thumbnail}</span>}
        </div>

        {uploading ? (
          <div className="upload__progress">
            <div className="progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <div className="progress__fill" style={{ width: `${progress}%` }} />
            </div>
            <p className="hint">{progress < 100 ? `Uploading… ${progress}%` : "Processing video…"}</p>
            {progress < 100 && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => abortRef.current.abort()}>
                Cancel upload
              </button>
            )}
          </div>
        ) : (
          <button className="btn btn--primary btn--lg">Publish video</button>
        )}
      </form>
    </div>
  );
}
