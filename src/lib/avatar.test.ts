// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import {
  AVATAR_MAX_BYTES,
  avatarSizeError,
  avatarTypeError,
  prepareAvatar,
} from "./avatar";

describe("avatar input rules", () => {
  it("accepts PNG, JPEG and WebP only", () => {
    expect(avatarTypeError("image/png")).toBeNull();
    expect(avatarTypeError("image/jpeg")).toBeNull();
    expect(avatarTypeError("image/webp")).toBeNull();
    expect(avatarTypeError("image/gif")).toBe("Choose a PNG, JPEG or WebP image.");
    expect(avatarTypeError("application/pdf")).toBe("Choose a PNG, JPEG or WebP image.");
  });

  it("caps uploads at 5 MB", () => {
    expect(avatarSizeError(AVATAR_MAX_BYTES)).toBeNull();
    expect(avatarSizeError(AVATAR_MAX_BYTES + 1)).toBe("Choose an image smaller than 5 MB.");
  });

  it("keeps the original bytes when the browser cannot resize", async () => {
    const blob = new Blob(["photo"], { type: "image/png" });
    await expect(prepareAvatar(blob)).resolves.toBe(blob);
  });
});
