import { describe, expect, it } from "vitest";
import { sanitizeJobHtml } from "./sanitize-html";

describe("sanitizeJobHtml", () => {
  it("strips script tags, event handlers, and javascript URLs", () => {
    const dirty = `
      <p onclick="alert(1)">Hello <strong>World</strong></p>
      <script>alert("xss")</script>
      <img src="x" onerror="fetch('evil')" />
      <a href="javascript:alert(1)">Bad Link</a>
      <iframe src="https://evil.example"></iframe>
    `;
    const clean = sanitizeJobHtml(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("onerror");
    expect(clean).not.toContain("javascript:");
    expect(clean).not.toContain("<iframe");
    expect(clean).toContain("<p>Hello <strong>World</strong></p>");
  });

  it("preserves safe formatting tags and forces safe rel/target on https links", () => {
    const dirty =
      '<h2>Role</h2><ul><li>Build <a href="https://3jinfotechsolutions.com">apps</a></li></ul>';
    const clean = sanitizeJobHtml(dirty);
    expect(clean).toContain("<h2>Role</h2>");
    expect(clean).toContain("<ul><li>Build");
    expect(clean).toContain('href="https://3jinfotechsolutions.com"');
    expect(clean).toContain('rel="noopener noreferrer nofollow"');
    expect(clean).toContain('target="_blank"');
  });
});
