import api from "./client";

// Every backend endpoint the frontend uses, in one place.
// Components call these functions instead of writing URLs themselves.

export const authApi = {
  register: (data) => api.post("/auth/register", data).then((r) => r.data),
  login: (data) => api.post("/auth/login", data).then((r) => r.data),
  me: () => api.get("/auth/me").then((r) => r.data.user),
};

export const videoApi = {
  list: (params) => api.get("/videos", { params }).then((r) => r.data),
  search: (params) => api.get("/videos/search", { params }).then((r) => r.data),
  mine: (params) => api.get("/videos/mine", { params }).then((r) => r.data),
  liked: (params) => api.get("/videos/liked", { params }).then((r) => r.data),
  subscriptions: (params) => api.get("/videos/subscriptions", { params }).then((r) => r.data),
  get: (id) => api.get(`/videos/${id}`).then((r) => r.data),
  related: (id) => api.get(`/videos/${id}/related`).then((r) => r.data.videos),
  // FormData makes axios send multipart/form-data (needed for files).
  // onUploadProgress drives the progress bar; signal allows cancelling.
  upload: (formData, { onProgress, signal } = {}) =>
    api
      .post("/videos/upload", formData, {
        timeout: 0, // big files can take minutes
        signal,
        onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
      })
      .then((r) => r.data.video),
  update: (id, data) => api.patch(`/videos/${id}`, data).then((r) => r.data.video),
  remove: (id) => api.delete(`/videos/${id}`).then((r) => r.data),
  addView: (id) => api.post(`/videos/${id}/view`).then((r) => r.data),
  like: (id) => api.post(`/videos/${id}/like`).then((r) => r.data),
  unlike: (id) => api.delete(`/videos/${id}/like`).then((r) => r.data),
};

export const commentApi = {
  list: (videoId, params) => api.get(`/videos/${videoId}/comments`, { params }).then((r) => r.data),
  add: (videoId, text) => api.post(`/videos/${videoId}/comments`, { text }).then((r) => r.data.comment),
  update: (id, text) => api.patch(`/comments/${id}`, { text }).then((r) => r.data.comment),
  remove: (id) => api.delete(`/comments/${id}`).then((r) => r.data),
};

export const userApi = {
  profile: (id) => api.get(`/users/${id}`).then((r) => r.data),
  videos: (id, params) => api.get(`/users/${id}/videos`, { params }).then((r) => r.data),
  updateMe: (data) => api.patch("/users/me", data).then((r) => r.data.user),
  subscriptions: () => api.get("/users/me/subscriptions").then((r) => r.data.channels),
  subscribe: (id) => api.post(`/users/${id}/subscribe`).then((r) => r.data),
  unsubscribe: (id) => api.delete(`/users/${id}/subscribe`).then((r) => r.data),
};
