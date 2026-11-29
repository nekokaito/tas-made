import { beforeEach, afterEach, expect, mock, spyOn, test } from "bun:test";
import { Writable } from "node:stream";

mock.module("server-only", () => ({}));
const id = "00000000-0000-4000-8000-000000000001";
const oldImage = `tasmade/users/${id}/00000000-0000-4000-8000-000000000002`;
let authenticated,
  blocked,
  profileVisible,
  currentImage,
  databaseError,
  uncertainCommit,
  uploadError,
  deleteError,
  uploads,
  destroyed,
  log;
const client = {
  auth: {
    getClaims: async () => ({
      data: {
        claims: {
          sub: id,
          amr: [{ timestamp: Math.floor(Date.now() / 1000) }],
        },
      },
      error: null,
    }),
    getUser: async () => ({
      data: { user: authenticated ? { id } : null },
      error: null,
    }),
  },
  from: () => ({
    select: (fields) => ({
      eq: () => ({
        maybeSingle: async () => ({
          data:
            !profileVisible || blocked
              ? null
              : fields === "updated_at"
                ? { updated_at: "2026-11-28T00:00:00Z" }
                : fields === "image_public_id"
                  ? { image_public_id: currentImage }
                  : { id, name: "Customer" },
          error: null,
        }),
      }),
    }),
  }),
  rpc: async (_name, input) => {
    const old = currentImage;
    if (!databaseError || uncertainCommit) currentImage = input.p_public_id;
    return { data: databaseError ? null : old, error: databaseError };
  },
};
mock.module("../lib/supabase/server", () => ({
  createClient: async () => client,
}));
mock.module("../lib/cloudinary", () => ({
  getCloudinary: () => ({
    uploader: {
      upload_stream: (options, done) => {
        uploads.push(options);
        return new Writable({
          write(_chunk, _encoding, callback) {
            callback();
          },
          final(callback) {
            done(
              uploadError ? new Error("Local upload failed") : null,
              uploadError
                ? undefined
                : {
                    public_id: options.public_id,
                    secure_url:
                      "https://res.cloudinary.com/demo/image/upload/new-avatar.webp",
                  },
            );
            callback();
          },
        });
      },
      destroy: async (publicId) => {
        destroyed.push(publicId);
        if (deleteError) throw new Error("Local deletion failed");
        return { result: "ok" };
      },
    },
  }),
}));
const { POST } = await import("../app/api/auth/photo/route");
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
function request(
  file = new File([png], "photo.png", { type: "image/png" }),
  origin = "http://localhost",
) {
  const data = new FormData();
  data.set("image", file);
  return new Request("http://localhost/api/auth/photo", {
    method: "POST",
    headers: { Origin: origin },
    body: data,
  });
}
beforeEach(() => {
  authenticated = true;
  blocked = false;
  profileVisible = true;
  currentImage = oldImage;
  databaseError = null;
  uncertainCommit = false;
  uploadError = false;
  deleteError = false;
  uploads = [];
  destroyed = [];
  log = spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => log.mockRestore());

test("photo uploads require an active customer and same-origin request", async () => {
  authenticated = false;
  expect((await POST(request())).status).toBe(401);
  authenticated = true;
  blocked = true;
  expect((await POST(request())).status).toBe(403);
  blocked = false;
  expect((await POST(request(undefined, "https://other.invalid"))).status).toBe(
    403,
  );
  expect(uploads).toHaveLength(0);
});
test("photo upload validates actual image bytes and bounded form size", async () => {
  expect(
    (
      await POST(
        request(new File(["not an image"], "fake.png", { type: "image/png" })),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await POST(
        request(
          new File([new Uint8Array(4 * 1024 * 1024 + 70000)], "large.png", {
            type: "image/png",
          }),
        ),
      )
    ).status,
  ).toBe(413);
  expect(uploads).toHaveLength(0);
});
test("successful replacement saves the new photo before cleaning the old owned asset", async () => {
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect((await response.json()).imageUrl).toBe(
    "https://res.cloudinary.com/demo/image/upload/new-avatar.webp",
  );
  expect(uploads[0].public_id).toStartWith(`tasmade/users/${id}/`);
  expect(uploads[0].transformation[0].width).toBe(512);
  expect(currentImage).toBe(uploads[0].public_id);
  expect(destroyed).toEqual([oldImage]);
});
test("stale profile changes reject the update and clean only the newly uploaded orphan", async () => {
  databaseError = { code: "40001" };
  expect((await POST(request())).status).toBe(409);
  expect(currentImage).toBe(oldImage);
  expect(destroyed).toEqual([uploads[0].public_id]);
});
test("uncertain database results preserve a photo that was actually committed", async () => {
  databaseError = { code: "NETWORK" };
  uncertainCommit = true;
  expect((await POST(request())).status).toBe(503);
  expect(destroyed).toEqual([]);
  expect(currentImage).toBe(uploads[0].public_id);
});
test("upload failures preserve the old photo and cleanup failures remain retryable", async () => {
  uploadError = true;
  expect((await POST(request())).status).toBe(502);
  expect(currentImage).toBe(oldImage);
  expect(destroyed).toEqual([]);
  uploadError = false;
  deleteError = true;
  expect((await POST(request())).status).toBe(200);
  expect(log).toHaveBeenCalled();
});
