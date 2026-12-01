import { describe, expect, it } from "vitest";
import { parseCheckinCode } from "@/lib/checkinCode";

describe("parseCheckinCode", () => {
  it("reads an officer's phone code", () => {
    expect(parseCheckinCode("chub:v1:12:ABCDEF0123456789")).toEqual({
      eventId: 12,
      token: "abcdef0123456789",
    });
  });

  it("reads the web app's venue link and ignores the host", () => {
    expect(
      parseCheckinCode("https://househub.example/check-in?event=7&token=0123456789abcdef"),
    ).toEqual({ eventId: 7, token: "0123456789abcdef" });
  });

  it("accepts a link without an event, leaving the event to be chosen", () => {
    expect(parseCheckinCode("https://x.test/check-in?token=0123456789abcdef")).toEqual({
      eventId: null,
      token: "0123456789abcdef",
    });
  });

  it.each([
    "",
    "hello",
    "483920",
    "chub:v1:12:xyz",
    "chub:v2:12:0123456789abcdef",
    "https://x.test/check-in?event=7&token=notahextoken",
    "https://x.test/check-in?event=7",
  ])("rejects %j", (text) => {
    expect(parseCheckinCode(text)).toBeNull();
  });
});
