const {
  escapeHtml,
  paragraph,
  code,
  button,
} = require("../../../../src/services/email/email.components");

describe("email components", () => {
  it("escapes HTML in user data", () => {
    expect(escapeHtml(`<script>"x"&'y'</script>`)).toBe(
      "&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;",
    );
    expect(paragraph("<b>Gael</b>")).toContain("&lt;b&gt;Gael&lt;/b&gt;");
  });

  it("renders a code block", () => {
    expect(code("608348")).toContain(">608348</p>");
  });

  it("only accepts https links in buttons", () => {
    expect(button({ label: "Ouvrir", url: "https://swiftgoma.com" })).toContain(
      'href="https://swiftgoma.com"',
    );
    expect(() => button({ label: "x", url: "javascript:alert(1)" })).toThrow(
      /https/,
    );
  });
});
