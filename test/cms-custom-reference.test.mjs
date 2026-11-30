import { beforeEach, expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));
let access, imageId, databaseError, deliveries, contentType;
mock.module("../lib/cms/auth", () => ({
  requireAdmin: async () => {
    if (access !== 200) {
      const { CmsError } = await import("../lib/cms/errors");
      throw new CmsError(access, "Admin access required");
    }
    const query = {
      select: () => query,
      eq: () => query,
      maybeSingle: async () => ({
        data: imageId ? { reference_image_public_id: imageId } : null,
        error: databaseError,
      }),
    };
    return { supabase: { from: () => query } };
  },
}));
mock.module("../lib/custom-request-media", () => ({
  requestImagePreview: async (id, size) => {
    deliveries.push({ id, size });
    return new Response("image", {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, no-store",
      },
    });
  },
}));
const { GET } = await import("../app/api/cms/reference/[id]/route");
const context = {
  params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000001" }),
};
beforeEach(() => {
  access = 200;
  imageId = "private/request";
  databaseError = null;
  deliveries = [];
  contentType = "image/webp";
});

test("CMS reference photos reject guests and non-admins before media access", async () => {
  for (access of [401, 403]) {
    expect((await GET(new Request("http://localhost"), context)).status).toBe(
      access,
    );
  }
  expect(deliveries).toHaveLength(0);
});

test("CMS photos use the stored reference and bounded thumbnail, preview and original sizes", async () => {
  for (const size of ["thumbnail", "preview", "original"]) {
    const response = await GET(
      new Request(`http://localhost/?size=${size}`),
      context,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/webp");
    expect(deliveries.at(-1)).toEqual({
      id: imageId,
      size: size === "thumbnail" ? "admin-thumbnail" : size,
    });
  }
  expect(
    (await GET(new Request("http://localhost/?size=9999"), context)).status,
  ).toBe(400);
  expect(deliveries).toHaveLength(3);
});

test("downloads deliver originals with safe filenames and retain admin authorization", async () => {
  for (const [type, extension] of [
    ["image/webp", "webp"],
    ["image/png", "png"],
    ["image/jpeg", "jpg"],
  ]) {
    contentType = type;
    const response = await GET(
      new Request("http://localhost/?download=1&size=thumbnail"),
      context,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Disposition")).toBe(
      `attachment; filename="custom-request-00000000-0000-4000-8000-000000000001.${extension}"`,
    );
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(deliveries.at(-1)).toEqual({ id: imageId, size: "original" });
  }
  expect(
    (await GET(new Request("http://localhost/?download=bad"), context)).status,
  ).toBe(400);
  deliveries = [];
  for (access of [401, 403])
    expect(
      (await GET(new Request("http://localhost/?download=1"), context)).status,
    ).toBe(access);
  expect(deliveries).toHaveLength(0);
});

test("missing references and database errors do not deliver an image", async () => {
  imageId = null;
  expect((await GET(new Request("http://localhost"), context)).status).toBe(
    404,
  );
  databaseError = { code: "40001", message: "Lookup failed" };
  expect((await GET(new Request("http://localhost"), context)).status).toBe(
    409,
  );
  expect(deliveries).toHaveLength(0);
});
