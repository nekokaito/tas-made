import { test, expect, mock, beforeEach, afterEach, spyOn } from "bun:test";
import { Writable } from "node:stream";

let failUpload = false;
let failDelete = false;
let destroyed = [];
let uploadOptions;
let log;
const publicId = "tasmade/products/00000000-0000-4000-8000-000000000001";
mock.module("server-only", () => ({}));
mock.module("../lib/cloudinary.ts", () => ({
  getCloudinary: () => ({
    uploader: {
      upload_stream: (options, done) => {
        uploadOptions = options;
        return new Writable({
          write(_chunk, _encoding, callback) {
            callback();
          },
          final(callback) {
            done(
              failUpload ? new Error("Local upload failure") : null,
              failUpload
                ? undefined
                : {
                    public_id: publicId,
                    secure_url: "https://example.invalid/image.webp",
                  },
            );
            callback();
          },
        });
      },
      destroy: async (id) => {
        destroyed.push(id);
        if (failDelete) throw new Error("Local deletion failure");
        return { result: "ok" };
      },
    },
  }),
}));
const { uploadProductImage, cleanupProductImage, readProductForm } =
  await import("../lib/cms/media.ts");
const database = (data = [], error = null) => ({
  from: () => ({
    select: () => ({ eq: () => ({ limit: async () => ({ data, error }) }) }),
  }),
});
beforeEach(() => {
  failUpload = false;
  failDelete = false;
  destroyed = [];
  uploadOptions = undefined;
  log = spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => log.mockRestore());

test("rejects unsupported content and oversized images before upload", async () => {
  await expect(
    uploadProductImage(
      new File(["not a jpeg"], "image.jpg", { type: "image/jpeg" }),
    ),
  ).rejects.toMatchObject({ status: 400 });
  await expect(
    uploadProductImage(
      new File([new Uint8Array(4 * 1024 * 1024 + 1)], "image.png"),
    ),
  ).rejects.toMatchObject({ status: 413 });
  expect(uploadOptions).toBeUndefined();
});
test("server upload reports successful assets and recoverable errors", async () => {
  const image = new File([new Uint8Array([255, 216, 255, 0])], "image.jpg");
  expect((await uploadProductImage(image)).public_id).toBe(publicId);
  expect(uploadOptions.transformation).toBeUndefined();
  failUpload = true;
  await expect(uploadProductImage(image)).rejects.toMatchObject({
    status: 502,
  });
});
test("cleanup deletes only unreferenced server-generated product assets", async () => {
  await cleanupProductImage(database([{ id: "existing-product" }]), publicId);
  await cleanupProductImage(database(), "someone-elses-asset");
  expect(destroyed).toEqual([]);
  await cleanupProductImage(database(), publicId);
  expect(destroyed).toEqual([publicId]);
});

test("private reference uploads retain authenticated delivery while product images stay public", async () => {
  const { uploadImage } = await import("../lib/media.ts");
  const image = new File([new Uint8Array([255, 216, 255, 0])], "image.jpg");
  await uploadImage(image, "tasmade/custom-orders/customer/request", {
    type: "authenticated",
  });
  expect(uploadOptions.type).toBe("authenticated");
  await uploadProductImage(image);
  expect(uploadOptions.type).toBe("upload");
});
test("uncertain database state preserves images and cleanup failures have retry references", async () => {
  await cleanupProductImage(
    database(null, { code: "LOCAL_TEST_ERROR" }),
    publicId,
  );
  expect(destroyed).toEqual([]);
  expect(log).toHaveBeenCalled();
  failDelete = true;
  await cleanupProductImage(database(), publicId);
  expect(log).toHaveBeenCalledWith("CMS media cleanup needs retry", {
    publicId,
  });
});
test("product multipart form has a hard stream limit", async () => {
  const form = new FormData();
  form.set("data", JSON.stringify({ name: "Test" }));
  form.set("image", new File(["test"], "image.jpg"));
  const parsed = await readProductForm(
    new Request("http://localhost/test", { method: "POST", body: form }),
  );
  expect(parsed.data).toEqual({ name: "Test" });
  expect(parsed.image.name).toBe("image.jpg");
  const oversized = new Request("http://localhost/test", {
    method: "POST",
    body: new Uint8Array(4 * 1024 * 1024 + 65537),
  });
  await expect(readProductForm(oversized)).rejects.toMatchObject({
    status: 413,
  });
});
