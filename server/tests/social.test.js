const { app, request, connectTestDB, disconnectTestDB, createUser, uploadVideo } = require("./helpers");

let alice;
let bob;
let carol;
let videoId;

beforeAll(async () => {
  await connectTestDB();
  alice = await createUser({ name: "Alice" });
  bob = await createUser({ name: "Bob" });
  carol = await createUser({ name: "Carol" });
  videoId = (await uploadVideo(alice.auth, { title: "Alice's video" })).body.video._id;
});
afterAll(disconnectTestDB);

describe("comments", () => {
  let commentId;

  it("adds a comment and updates the counter", async () => {
    const res = await request(app).post(`/api/videos/${videoId}/comments`).set("Authorization", bob.auth).send({ text: "  Great video!  " });
    expect(res.status).toBe(201);
    expect(res.body.comment.text).toBe("Great video!");
    expect(res.body.comment.user.name).toBe("Bob");
    commentId = res.body.comment._id;

    const video = await request(app).get(`/api/videos/${videoId}`);
    expect(video.body.video.commentsCount).toBe(1);
  });

  it("rejects empty or too-long comments (400) and anonymous comments (401)", async () => {
    const empty = await request(app).post(`/api/videos/${videoId}/comments`).set("Authorization", bob.auth).send({ text: "   " });
    const long = await request(app).post(`/api/videos/${videoId}/comments`).set("Authorization", bob.auth).send({ text: "x".repeat(1001) });
    const anon = await request(app).post(`/api/videos/${videoId}/comments`).send({ text: "hi" });
    expect([empty.status, long.status, anon.status]).toEqual([400, 400, 401]);
  });

  it("lists comments newest first with pagination", async () => {
    await request(app).post(`/api/videos/${videoId}/comments`).set("Authorization", carol.auth).send({ text: "Second" });
    const res = await request(app).get(`/api/videos/${videoId}/comments?limit=1`);
    expect(res.body.comments[0].text).toBe("Second");
    expect(res.body.pagination).toMatchObject({ total: 2, hasMore: true });
  });

  it("only the author can edit a comment", async () => {
    const other = await request(app).patch(`/api/comments/${commentId}`).set("Authorization", carol.auth).send({ text: "edited" });
    expect(other.status).toBe(403);
    const own = await request(app).patch(`/api/comments/${commentId}`).set("Authorization", bob.auth).send({ text: "Edited!" });
    expect(own.status).toBe(200);
    expect(own.body.comment.text).toBe("Edited!");
  });

  it("a random user cannot delete someone else's comment (403)", async () => {
    const res = await request(app).delete(`/api/comments/${commentId}`).set("Authorization", carol.auth);
    expect(res.status).toBe(403);
  });

  it("the video owner can delete any comment on their video", async () => {
    const res = await request(app).delete(`/api/comments/${commentId}`).set("Authorization", alice.auth);
    expect(res.status).toBe(200);
    const video = await request(app).get(`/api/videos/${videoId}`);
    expect(video.body.video.commentsCount).toBe(1);
  });

  it("returns 404 for a comment that doesn't exist", async () => {
    const res = await request(app).delete(`/api/comments/64b000000000000000000000`).set("Authorization", alice.auth);
    expect(res.status).toBe(404);
  });
});

describe("profiles and subscriptions", () => {
  it("shows a public profile without the email", async () => {
    const res = await request(app).get(`/api/users/${alice.user._id}`);
    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe("Alice");
    expect(res.body.user.email).toBeUndefined();
    expect(res.body.stats.videosCount).toBe(1);
  });

  it("lists a user's videos", async () => {
    const res = await request(app).get(`/api/users/${alice.user._id}/videos`);
    expect(res.body.videos).toHaveLength(1);
  });

  it("subscribes once (idempotent) and shows up in the feed", async () => {
    await request(app).post(`/api/users/${alice.user._id}/subscribe`).set("Authorization", bob.auth);
    const again = await request(app).post(`/api/users/${alice.user._id}/subscribe`).set("Authorization", bob.auth);
    expect(again.body).toEqual({ subscribed: true, subscribersCount: 1 });

    const profile = await request(app).get(`/api/users/${alice.user._id}`).set("Authorization", bob.auth);
    expect(profile.body.isSubscribed).toBe(true);

    const feed = await request(app).get("/api/videos/subscriptions").set("Authorization", bob.auth);
    expect(feed.body.videos.map((v) => v._id)).toEqual([videoId]);

    const subs = await request(app).get("/api/users/me/subscriptions").set("Authorization", bob.auth);
    expect(subs.body.channels.map((c) => c.name)).toEqual(["Alice"]);
  });

  it("cannot subscribe to yourself (400)", async () => {
    const res = await request(app).post(`/api/users/${alice.user._id}/subscribe`).set("Authorization", alice.auth);
    expect(res.status).toBe(400);
  });

  it("unsubscribes and the count never goes negative", async () => {
    const res = await request(app).delete(`/api/users/${alice.user._id}/subscribe`).set("Authorization", bob.auth);
    expect(res.body).toEqual({ subscribed: false, subscribersCount: 0 });
    const again = await request(app).delete(`/api/users/${alice.user._id}/subscribe`).set("Authorization", bob.auth);
    expect(again.body.subscribersCount).toBe(0);
  });

  it("updates my own name and bio", async () => {
    const res = await request(app).patch("/api/users/me").set("Authorization", carol.auth).send({ name: "Carol D", bio: "I make videos" });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: "Carol D", bio: "I make videos" });
  });

  it("rejects an empty name (400)", async () => {
    const res = await request(app).patch("/api/users/me").set("Authorization", carol.auth).send({ name: "" });
    expect(res.status).toBe(400);
  });
});
