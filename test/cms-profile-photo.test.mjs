import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { Writable } from "node:stream";

mock.module("server-only", () => ({}));

const adminId = "00000000-0000-4000-8000-000000000001";
const oldPhoto = `tasmade/admins/${adminId}/00000000-0000-4000-8000-000000000002`;
const photoUrl = (id) =>
  `https://res.cloudinary.com/local/image/upload/v123/${id}.png`;
let role,
  currentPhoto,
  databaseError,
  uncertainCommit,
  uploads,
  destroyed,
  logs;

const supabase = {
  auth: {
    getUser: async () => ({
      data: { user: role ? { id: adminId } : null },
      error: null,
    }),
    getClaims: async () => ({
      data: {
        claims: {
          sub: adminId,
          amr: [{ timestamp: Math.floor(Date.now() / 1000) }],
        },
      },
      error: null,
    }),
  },
  from: (table) => {
    expect(table).toBe("admins");
    return {
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data:
              role === "admin"
                ? { id: adminId, image_public_id: currentPhoto }
                : null,
            error: null,
          }),
        }),
      }),
    };
  },
  rpc: async (name, input) => {
    expect(name).toBe("cms_save_admin_photo");
    const previous = currentPhoto;
    expect(input.p_expected_public_id).toBe(previous);
    expect(input.p_image_url).toBe(photoUrl(input.p_public_id));
    if (!databaseError || uncertainCommit) currentPhoto = input.p_public_id;
    return { data: databaseError ? null : previous, error: databaseError };
  },
};

mock.module("../lib/supabase/server", () => ({
  createClient: async (scope) => {
    expect(scope).toBe("cms");
    return supabase;
  },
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
            done(null, {
              public_id: options.public_id,
              secure_url: photoUrl(options.public_id),
            });
            callback();
          },
        });
      },
      destroy: async (id) => {
        destroyed.push(id);
        return { result: "ok" };
      },
    },
  }),
}));

const { POST } = await import("../app/api/cms/profile/photo/route");
function request({ origin = "http://localhost", validImage = true } = {}) {
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
  const form = new FormData();
  form.set(
    "image",
    new File([validImage ? png : "invalid"], "photo.png", {
      type: "image/png",
    }),
  );
  return new Request("http://localhost/api/cms/profile/photo", {
    method: "POST",
    headers: { Origin: origin },
    body: form,
  });
}

beforeEach(() => {
  role = "admin";
  currentPhoto = oldPhoto;
  databaseError = null;
  uncertainCommit = false;
  uploads = [];
  destroyed = [];
  logs = spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => logs.mockRestore());

test("photo upload requires an admin and a valid same-origin image form", async () => {
  role = null;
  expect((await POST(request())).status).toBe(401);
  role = "customer";
  expect((await POST(request())).status).toBe(403);
  role = "admin";
  expect((await POST(request({ origin: "http://other.invalid" }))).status).toBe(
    403,
  );
  expect((await POST(request({ validImage: false }))).status).toBe(400);
  expect(uploads).toHaveLength(0);
});

test("replacement uploads a square admin photo and retires the previous asset", async () => {
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ imageUrl: photoUrl(currentPhoto) });
  expect(uploads[0].public_id.startsWith(`tasmade/admins/${adminId}/`)).toBe(
    true,
  );
  expect(uploads[0].transformation).toEqual([
    { width: 512, height: 512, crop: "fill", gravity: "auto" },
  ]);
  expect(destroyed).toEqual([oldPhoto]);
});

test("failed saves clean up only unreferenced new images", async () => {
  databaseError = { code: "40001", message: "Local stale write" };
  expect((await POST(request())).status).toBe(409);
  expect(currentPhoto).toBe(oldPhoto);
  expect(destroyed).toEqual([uploads[0].public_id]);

  databaseError = { code: "08006", message: "Local connection error" };
  uncertainCommit = true;
  expect((await POST(request())).status).toBe(500);
  expect(currentPhoto).toBe(uploads[1].public_id);
  expect(destroyed).toEqual([uploads[0].public_id]);
});
