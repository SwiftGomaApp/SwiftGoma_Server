const emailRenderer = require("../../../../src/services/email/email.renderer");

describe("email renderer", () => {
  it("wraps a template in the layout (logo, title, footer links)", () => {
    const { subject, html, text } = emailRenderer.renderEmail("test", {
      name: "Gael",
    });

    expect(subject).toBe("Test d'envoi SwiftGoma");
    expect(html).toContain('src="https://cdn.swiftgoma.com/logo-icon.png"');
    expect(html).toContain("Test d&#39;envoi");
    expect(html).toContain("Bonjour Gael,");
    expect(html).toContain("https://swiftgoma.com/legal/terms");
    expect(html).toContain("https://swiftgoma.com/legal/privacy");
    expect(html).toContain("https://swiftgoma.com/help");
    expect(html).toContain("family=Geist");
    expect(html).toContain(`© ${new Date().getFullYear()} SwiftGoma`);
  });

  it("builds a plain-text version with the footer links", () => {
    const { text } = emailRenderer.renderEmail("test", {});

    expect(text).toContain("Bonjour,");
    expect(text).toContain("Centre d'aide : https://swiftgoma.com/help");
    expect(text).not.toContain("<");
  });

  it("escapes template data", () => {
    const { html } = emailRenderer.renderEmail("test", { name: "<img src=x>" });

    expect(html).not.toContain("<img src=x>");
  });

  it("rejects an unknown template", () => {
    expect(() => emailRenderer.renderEmail("nope")).toThrow(
      /Unknown email template/,
    );
  });
});
