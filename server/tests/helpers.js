const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../app");

// Safety check: the test suite deletes its database, so refuse to run
// against anything that isn't clearly a test database.
const connectTestDB = async () => {
  const dbName = new URL(process.env.MONGO_URL.replace(/^mongodb\+srv/, "mongodb")).pathname.slice(1);
  if (!dbName.includes("test")) {
    throw new Error(`Refusing to run tests against database "${dbName}". Use a name containing "test".`);
  }
  await mongoose.connect(process.env.MONGO_URL);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
};

const disconnectTestDB = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
};

let counter = 0;
// Registers a fresh user and returns { user, token, auth } where auth is the header value.
const createUser = async (overrides = {}) => {
  counter += 1;
  const body = {
    name: `User ${counter}`,
    email: `user${counter}-${Date.now()}@test.com`,
    password: "Password123",
    ...overrides,
  };
  const res = await request(app).post("/api/auth/register").send(body);
  if (res.status !== 201) throw new Error(`createUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { user: res.body.user, token: res.body.token, auth: `Bearer ${res.body.token}`, password: body.password };
};

const uploadVideo = (auth, fields = {}) => {
  const req = request(app).post("/api/videos/upload").set("Authorization", auth);
  const data = { title: "Test video", description: "A test description", tags: "testing, demo", ...fields };
  Object.entries(data).forEach(([k, v]) => req.field(k, v));
  return req.attach("video", Buffer.from("fake video bytes"), { filename: "clip.mp4", contentType: "video/mp4" });
};

module.exports = { app, request, connectTestDB, disconnectTestDB, createUser, uploadVideo };
