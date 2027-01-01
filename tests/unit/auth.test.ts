import { describe, expect, it } from "vitest";
import { checks, emailOk, formatMobile } from "@/features/auth/checks";
import { consumeEmailLink, requestEmailLink, requestPasswordReset, resetPassword, signIn } from "@/server/application/auth";
import { DEMO_USERS } from "@/server/infrastructure/seed";
import { NOW, setup } from "./helpers";

describe("auth form checks", () => {
  it("uses the prototype's copy", () => {
    expect(checks.email("")).toBe("Enter your email");
    expect(checks.email("a@b")).toBe("Enter an email like name@agency.pk");
    expect(checks.email(" a@b.pk ")).toBe("");
    expect(emailOk("a b@c.com")).toBe(false);
    expect(checks.password("")).toBe("Enter your password");
    expect(checks.agency("  ")).toBe("Enter your agency's name");
    expect(checks.phone("")).toBe("Enter a mobile number");
    expect(checks.phone("021 1234567")).toBe("Enter a mobile number like 300 1234567");
    expect(checks.phone("+92 300 1234567")).toBe("");
    expect(checks.newPassword("")).toBe("Choose a password");
    expect(checks.newPassword("short")).toBe("Use at least 8 characters");
  });

  it("formats a mobile number as the field shows it", () => {
    expect(formatMobile("03001234567")).toBe("300 1234567");
    expect(formatMobile("0300 12345")).toBe("0300 12345");
  });
});

describe("email links and resets", () => {
  const capture = () => {
    const d = setup();
    const sent: string[] = [];
    d.mailer = { send: (_to, _subject, link) => void sent.push(link) };
    return { d, sent };
  };

  it("a sign-in link works once, and unknown emails send nothing", async () => {
    const { d, sent } = capture();
    expect((await requestEmailLink(d, "nobody@x.pk", "http://h")).ok).toBe(true);
    expect(sent).toHaveLength(0);
    await requestEmailLink(d, DEMO_USERS.owner, "http://h");
    const token = new URL(sent[0]).searchParams.get("token")!;
    expect(sent[0]).toMatch(/^http:\/\/h\/auth\/link\?token=/);
    expect((await consumeEmailLink(d, token)).ok).toBe(true);
    expect((await consumeEmailLink(d, token)).ok).toBe(false);
  });

  it("a reset link sets the password once", async () => {
    const { d, sent } = capture();
    await requestPasswordReset(d, DEMO_USERS.kamran, "http://h");
    const token = new URL(sent[0]).searchParams.get("token")!;
    expect((await resetPassword(d, token, "brand-new-pass", NOW)).ok).toBe(true);
    expect((await signIn(d, DEMO_USERS.kamran, "brand-new-pass")).ok).toBe(true);
    expect((await resetPassword(d, token, "another-pass", NOW)).ok).toBe(false);
  });
});
