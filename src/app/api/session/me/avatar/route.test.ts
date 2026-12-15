import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
const getProfile = vi.fn();
const gatewayFetch = vi.fn();

vi.mock("@/lib/session", () => ({
  getAccessToken: () => getAccessToken(),
  getProfile: () => getProfile(),
  gatewayFetch: (...args: unknown[]) => gatewayFetch(...args),
}));

import { GET } from "./route";
import { POST as confirmAvatar } from "./confirm/route";
import { POST as presignAvatar } from "./presign/route";

function post(body: unknown): Request {
  return new Request("http://localhost/api/session/me/avatar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  getAccessToken.mockReset();
  getProfile.mockReset();
  gatewayFetch.mockReset();
  getAccessToken.mockResolvedValue("session-token");
  getProfile.mockResolvedValue({ id: "user-1" });
});

describe("profile avatar BFF routes", () => {
  it("serves the current user's avatar bytes without public caching", async () => {
    gatewayFetch.mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      }),
    );

    const response = await GET();

    expect(gatewayFetch).toHaveBeenCalledWith("/iam/users/user-1/avatar", {}, "session-token");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("requires a session to read an avatar", async () => {
    getAccessToken.mockResolvedValue(null);
    const response = await GET();
    expect(response.status).toBe(401);
    expect(gatewayFetch).not.toHaveBeenCalled();
  });

  it("forwards a missing avatar as 404", async () => {
    gatewayFetch.mockResolvedValue(new Response(null, { status: 404 }));
    const response = await GET();
    expect(response.status).toBe(404);
  });

  it("forwards the presign request to IAM", async () => {
    gatewayFetch.mockResolvedValue(
      new Response(JSON.stringify({ data: { upload_url: "https://s3/put", object_key: "key" } }), {
        status: 200,
      }),
    );

    const response = await presignAvatar(post({ content_type: "image/png" }));

    expect(gatewayFetch).toHaveBeenCalledWith(
      "/iam/users/user-1/avatar/presign",
      { method: "POST", body: JSON.stringify({ content_type: "image/png" }) },
      "session-token",
    );
    expect(response.status).toBe(200);
  });

  it("forwards the confirm request to IAM", async () => {
    gatewayFetch.mockResolvedValue(
      new Response(JSON.stringify({ data: { avatar_url: "/api/v1/iam/users/user-1/avatar" } }), {
        status: 200,
      }),
    );

    const response = await confirmAvatar(post({ object_key: "tenant/t/avatars/u/a.png" }));

    expect(gatewayFetch).toHaveBeenCalledWith(
      "/iam/users/user-1/avatar/confirm",
      { method: "POST", body: JSON.stringify({ object_key: "tenant/t/avatars/u/a.png" }) },
      "session-token",
    );
    expect(response.status).toBe(200);
  });

  it("rejects an unauthenticated upload step", async () => {
    getAccessToken.mockResolvedValue(null);
    const presign = await presignAvatar(post({ content_type: "image/png" }));
    const confirm = await confirmAvatar(post({ object_key: "key" }));
    expect(presign.status).toBe(401);
    expect(confirm.status).toBe(401);
    expect(gatewayFetch).not.toHaveBeenCalled();
  });
});
