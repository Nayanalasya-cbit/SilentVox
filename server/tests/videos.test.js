const { app, request, connectTestDB, disconnectTestDB, createUser, uploadVideo } = require("./helpers");

let alice;
let bob;

beforeAll(async () => {
  await connectTestDB();
  alice = await createUser({ name: "Alice" });
  bob = await createUser({ name: "Bob" });
});
afterAll(disconnectTestDB);

describe("upload", () => {
  it("uploads a video with tags (201)", async () => {
    const res = await uploadVideo(alice.auth, { title: "Learn React Hooks", tags: "React, hooks, #react" });
    expect(res.status).toBe(201);
    expect(res.body.video.title).toBe("Learn React Hooks");
    expect(res.body.video.tags).toEqual(["react", "hooks"]); // cleaned + de-duplicated
    expect(res.body.video.uploadedBy.name).toBe("Alice");
    expect(res.body.video.uploadedBy.email).toBeUndefined(); // no email leak
    expect(res.body.video.storageId).toBeUndefined();
  });

  it("requires login (401)", async () => {
    const res = await request(app).post("/api/videos/upload").field("title", "x");
    expect(res.status).toBe(401);
  });

  it("requires a title (400)", async () => {
    const res = await uploadVideo(alice.auth, { title: "" });
    expect(res.status).toBe(400);
  });

  it("requires a video file (400)", async () => {
    const res = await request(app).post("/api/videos/upload").set("Authorization", alice.auth).field("title", "No file");
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Video file is required");
  });

  it("rejects a video over the size limit with 413 and leaves no temp files", async () => {
    const fs = require("fs");
    const { TEMP_DIR } = require("../middleware/upload");
    const before = fs.readdirSync(TEMP_DIR).length;
    const res = await request(app)
      .post("/api/videos/upload")
      .set("Authorization", alice.auth)
      .field("title", "Too big")
      .attach("video", Buffer.alloc(1.5 * 1024 * 1024), { filename: "big.mp4", contentType: "video/mp4" });
    expect(res.status).toBe(413);
    expect(res.body.message).toMatch(/too large \(max 1 MB\)/);
    expect(fs.readdirSync(TEMP_DIR).length).toBe(before);
  });

  it("cleans up temp files after a successful upload and after a failed one", async () => {
    const fs = require("fs");
    const { TEMP_DIR } = require("../middleware/upload");
    const before = fs.readdirSync(TEMP_DIR).length;
    const ok = await uploadVideo(alice.auth, { title: "Temp check" });
    await uploadVideo(alice.auth, { title: "" }); // fails validation after the file was received
    expect(fs.readdirSync(TEMP_DIR).length).toBe(before);
    await request(app).delete(`/api/videos/${ok.body.video._id}`).set("Authorization", alice.auth);
  });

  it("rejects non-video files (400)", async () => {
    const res = await request(app)
      .post("/api/videos/upload")
      .set("Authorization", alice.auth)
      .field("title", "Sneaky")
      .attach("video", Buffer.from("MZ..."), { filename: "virus.exe", contentType: "application/octet-stream" });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Only MP4/);
  });
});

describe("listing, search and pagination", () => {
  beforeAll(async () => {
    await uploadVideo(alice.auth, { title: "Node.js crash course", tags: "node" });
    await uploadVideo(bob.auth, { title: "Cooking biryani", description: "Hyderabadi style", tags: "food" });
  });

  it("lists videos newest first with pagination info", async () => {
    const res = await request(app).get("/api/videos?limit=2");
    expect(res.status).toBe(200);
    expect(res.body.videos).toHaveLength(2);
    expect(res.body.videos[0].title).toBe("Cooking biryani");
    expect(res.body.pagination).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2, hasMore: true });
  });

  it("returns page 2", async () => {
    const res = await request(app).get("/api/videos?limit=2&page=2");
    expect(res.body.videos).toHaveLength(1);
    expect(res.body.pagination.hasMore).toBe(false);
  });

  it("caps the limit at 50", async () => {
    const res = await request(app).get("/api/videos?limit=1000");
    expect(res.body.pagination.limit).toBe(50);
  });

  it("searches title, description and tags, case-insensitively", async () => {
    expect((await request(app).get("/api/videos/search?q=REACT")).body.videos).toHaveLength(1);
    expect((await request(app).get("/api/videos/search?q=hyderabadi")).body.videos).toHaveLength(1);
    expect((await request(app).get("/api/videos/search?q=food")).body.videos).toHaveLength(1);
    expect((await request(app).get("/api/videos/search?q=zzzz")).body.videos).toHaveLength(0);
  });

  it("treats regex characters as plain text", async () => {
    const res = await request(app).get("/api/videos/search?q=.*");
    expect(res.status).toBe(200);
    expect(res.body.videos).toHaveLength(0);
    const dot = await request(app).get("/api/videos/search?q=Node.js");
    expect(dot.body.videos).toHaveLength(1);
  });

  it("rejects a missing or repeated q (400, not a crash)", async () => {
    expect((await request(app).get("/api/videos/search")).status).toBe(400);
    expect((await request(app).get("/api/videos/search?q=a&q=b")).status).toBe(400);
  });

  it("filters by tag", async () => {
    const res = await request(app).get("/api/videos?tag=node");
    expect(res.body.videos.map((v) => v.title)).toEqual(["Node.js crash course"]);
  });

  it("lists only my videos at /mine", async () => {
    const res = await request(app).get("/api/videos/mine").set("Authorization", bob.auth);
    expect(res.body.videos.map((v) => v.title)).toEqual(["Cooking biryani"]);
  });
});

describe("single video, views, likes", () => {
  let videoId;
  beforeAll(async () => {
    videoId = (await uploadVideo(alice.auth, { title: "Likeable", tags: "react" })).body.video._id;
  });

  it("gets a video by id (public)", async () => {
    const res = await request(app).get(`/api/videos/${videoId}`);
    expect(res.status).toBe(200);
    expect(res.body.video.title).toBe("Likeable");
    expect(res.body.isLiked).toBe(false);
  });

  it("returns 400 for an invalid id and 404 for a missing one", async () => {
    expect((await request(app).get("/api/videos/not-an-id")).status).toBe(400);
    expect((await request(app).get("/api/videos/64b000000000000000000000")).status).toBe(404);
  });

  it("increments the view count", async () => {
    for (let i = 0; i < 3; i += 1) {
      const r = await request(app).post(`/api/videos/${videoId}/view`);
      expect(r.body.views).toBe(i + 1);
    }
    const res = await request(app).get(`/api/videos/${videoId}`);
    expect(res.body.video.views).toBe(3);
  });

  it("likes once even if liked twice, then unlikes", async () => {
    await request(app).post(`/api/videos/${videoId}/like`).set("Authorization", bob.auth);
    const second = await request(app).post(`/api/videos/${videoId}/like`).set("Authorization", bob.auth);
    expect(second.body).toEqual({ liked: true, likesCount: 1 });

    const view = await request(app).get(`/api/videos/${videoId}`).set("Authorization", bob.auth);
    expect(view.body.isLiked).toBe(true);

    const liked = await request(app).get("/api/videos/liked").set("Authorization", bob.auth);
    expect(liked.body.videos.map((v) => v._id)).toContain(videoId);

    const un = await request(app).delete(`/api/videos/${videoId}/like`).set("Authorization", bob.auth);
    expect(un.body).toEqual({ liked: false, likesCount: 0 });
    const unAgain = await request(app).delete(`/api/videos/${videoId}/like`).set("Authorization", bob.auth);
    expect(unAgain.body.likesCount).toBe(0); // never negative
  });

  it("liking requires login", async () => {
    expect((await request(app).post(`/api/videos/${videoId}/like`)).status).toBe(401);
  });

  it("returns related videos, excluding the video itself", async () => {
    const res = await request(app).get(`/api/videos/${videoId}/related`);
    expect(res.status).toBe(200);
    const ids = res.body.videos.map((v) => v._id);
    expect(ids).not.toContain(videoId);
    expect(res.body.videos[0].tags).toContain("react"); // same tag ranks first
  });
});

describe("update and delete (ownership)", () => {
  let videoId;
  beforeEach(async () => {
    videoId = (await uploadVideo(alice.auth, { title: "Owned by Alice" })).body.video._id;
  });

  it("owner can update title, description and tags", async () => {
    const res = await request(app)
      .patch(`/api/videos/${videoId}`)
      .set("Authorization", alice.auth)
      .send({ title: "New title", description: "New desc", tags: "a,b" });
    expect(res.status).toBe(200);
    expect(res.body.video).toMatchObject({ title: "New title", description: "New desc", tags: ["a", "b"] });
  });

  it("another user cannot update (403)", async () => {
    const res = await request(app).patch(`/api/videos/${videoId}`).set("Authorization", bob.auth).send({ title: "Hacked" });
    expect(res.status).toBe(403);
  });

  it("rejects an empty title on update (400)", async () => {
    const res = await request(app).patch(`/api/videos/${videoId}`).set("Authorization", alice.auth).send({ title: " " });
    expect(res.status).toBe(400);
  });

  it("another user cannot delete (403)", async () => {
    const res = await request(app).delete(`/api/videos/${videoId}`).set("Authorization", bob.auth);
    expect(res.status).toBe(403);
  });

  it("owner can delete; likes and comments go with it", async () => {
    const Like = require("../models/Like");
    const Comment = require("../models/Comment");
    await request(app).post(`/api/videos/${videoId}/like`).set("Authorization", bob.auth);
    await request(app).post(`/api/videos/${videoId}/comments`).set("Authorization", bob.auth).send({ text: "nice" });

    const res = await request(app).delete(`/api/videos/${videoId}`).set("Authorization", alice.auth);
    expect(res.status).toBe(200);
    expect((await request(app).get(`/api/videos/${videoId}`)).status).toBe(404);
    expect(await Like.countDocuments({ video: videoId })).toBe(0);
    expect(await Comment.countDocuments({ video: videoId })).toBe(0);
  });
});
