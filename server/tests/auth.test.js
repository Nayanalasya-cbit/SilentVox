const { app, request, connectTestDB, disconnectTestDB, createUser } = require("./helpers");

beforeAll(connectTestDB);
afterAll(disconnectTestDB);

describe("POST /api/auth/register", () => {
  it("creates a user, returns a token and never returns the password", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Lasya", email: "Lasya@Example.com", password: "Password123" });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe("lasya@example.com"); // normalised to lowercase
    expect(res.body.user.password).toBeUndefined();
  });

  it("rejects a duplicate email, even with different capitals (409)", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Copy", email: "LASYA@example.com", password: "Password123" });
    expect(res.status).toBe(409);
  });

  it("returns 400 with per-field errors for invalid input", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "", email: "bad", password: "short" });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.errors).sort()).toEqual(["email", "name", "password"]);
  });

  it("blocks NoSQL injection objects in place of strings", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "x", email: { $gt: "" }, password: "Password123" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for malformed JSON", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .set("Content-Type", "application/json")
      .send('{"name": ');
    expect(res.status).toBe(400);
  });
});

describe("POST /api/auth/login", () => {
  it("logs in with correct credentials", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "lasya@example.com", password: "Password123" });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it("returns the same 401 for a wrong password and an unknown email", async () => {
    const wrongPass = await request(app).post("/api/auth/login").send({ email: "lasya@example.com", password: "Wrong1234" });
    const noUser = await request(app).post("/api/auth/login").send({ email: "nobody@example.com", password: "Wrong1234" });
    expect(wrongPass.status).toBe(401);
    expect(noUser.status).toBe(401);
    expect(wrongPass.body.message).toBe(noUser.body.message);
  });

  it("blocks injection: { $ne: null } as email", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/auth/me", () => {
  it("returns the current user with a valid token", async () => {
    const { auth, user } = await createUser();
    const res = await request(app).get("/api/auth/me").set("Authorization", auth);
    expect(res.status).toBe(200);
    expect(res.body.user._id).toBe(user._id);
    expect(res.body.user.password).toBeUndefined();
  });

  it("returns 401 without a token", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
  });

  it("returns 401 with a tampered token", async () => {
    const { token } = await createUser();
    const res = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}x`);
    expect(res.status).toBe(401);
  });

  it("returns 401 if the token's user has been deleted", async () => {
    const User = require("../models/User");
    const { auth, user } = await createUser();
    await User.deleteOne({ _id: user._id });
    const res = await request(app).get("/api/auth/me").set("Authorization", auth);
    expect(res.status).toBe(401);
  });
});

describe("misc", () => {
  it("health check reports the database as connected", async () => {
    const res = await request(app).get("/api/health");
    expect(res.body).toEqual({ status: "ok", database: "connected" });
  });

  it("unknown API routes return JSON 404", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/Route not found/);
  });
});
