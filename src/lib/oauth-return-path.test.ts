import { describe, expect, it } from "vitest";
import { oauthReturnPath } from "./oauth-return-path";

describe("OAuth login return boundaries", () => {
  it("preserves the consent id, query, and fragment", () => {
    expect(oauthReturnPath("/.lovable/oauth/consent?authorization_id=abc&source=claude#confirm")).toBe("/.lovable/oauth/consent?authorization_id=abc&source=claude#confirm");
  });
  it.each(["https://outside.invalid", "//outside.invalid", "/\\outside.invalid/", "/auth\n", "/auth\u007f", null])("rejects unsafe return %s", value => {
    expect(oauthReturnPath(value)).toBe("/");
  });
  it("returns the canonical path", () => {
    expect(oauthReturnPath("/a/../.lovable/oauth/consent?authorization_id=abc")).toBe("/.lovable/oauth/consent?authorization_id=abc");
  });
});
