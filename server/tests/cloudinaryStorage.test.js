// Unit test for the Cloudinary driver with the Cloudinary SDK mocked,
// so it runs without network access or a real account.
jest.mock("../config/cloudinary", () => ({
  uploader: {
    upload_large: jest.fn((path, options, cb) =>
      cb(null, {
        secure_url: "https://res.cloudinary.com/demo/video/upload/v1/silentvox/videos/abc.mp4",
        public_id: "silentvox/videos/abc",
        duration: 12.6,
      })
    ),
    upload: jest.fn().mockResolvedValue({ secure_url: "https://res.cloudinary.com/demo/image/upload/t.jpg", public_id: "silentvox/thumbnails/t" }),
    destroy: jest.fn().mockResolvedValue({ result: "ok" }),
  },
  url: jest.fn(() => "https://res.cloudinary.com/demo/video/upload/so_1/silentvox/videos/abc.jpg"),
}));

const cloudinary = require("../config/cloudinary");
const storage = require("../services/storage/cloudinaryStorage");

it("uploads a video in chunks from the temp file and builds a thumbnail URL", async () => {
  const saved = await storage.saveVideo({ path: "/tmp/clip.mp4" });
  expect(saved).toEqual({
    url: expect.stringContaining("abc.mp4"),
    storageId: "silentvox/videos/abc",
    duration: 13,
    thumbnailUrl: expect.stringContaining(".jpg"),
  });
  const [filePath, options] = cloudinary.uploader.upload_large.mock.calls[0];
  expect(filePath).toBe("/tmp/clip.mp4");
  expect(options).toMatchObject({ resource_type: "video", folder: "silentvox/videos", chunk_size: 20 * 1024 * 1024 });
});

it("turns Cloudinary's plan size error into a clear 413", async () => {
  cloudinary.uploader.upload_large.mockImplementationOnce((p, o, cb) =>
    cb({ http_code: 400, message: "File size too large. Got 157286400. Maximum is 104857600." })
  );
  await expect(storage.saveVideo({ path: "/tmp/big.mp4" })).rejects.toMatchObject({
    statusCode: 413,
    message: expect.stringMatching(/free plan accepts videos up to 100 MB/),
  });
});

it("uploads a custom thumbnail image", async () => {
  const saved = await storage.saveImage({ path: "/tmp/t.jpg" });
  expect(saved.storageId).toBe("silentvox/thumbnails/t");
});

it("deletes by public id with the right resource type", async () => {
  await storage.remove("silentvox/videos/abc", "video");
  expect(cloudinary.uploader.destroy).toHaveBeenCalledWith("silentvox/videos/abc", { resource_type: "video" });
});

it("selects Cloudinary when credentials are set", () => {
  process.env.CLOUDINARY_CLOUD_NAME = "demo";
  process.env.CLOUDINARY_API_KEY = "key";
  process.env.CLOUDINARY_API_SECRET = "secret";
  const { getStorage } = require("../services/storage");
  expect(getStorage().name).toBe("cloudinary");
});
