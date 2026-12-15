import { afterEach, describe, expect, test } from "bun:test";
import { oauthConfig } from "./oauth";

const VALID_SECRET = "a".repeat(32);

describe("oauthConfig", () => {
  const savedSecret = process.env.URSA_AUTH_SECRET;
  const savedUrl = process.env.URSA_URL;
  const savedEnv = process.env.NODE_ENV;
  const savedWarn = console.warn;

  afterEach(() => {
    process.env.URSA_AUTH_SECRET = savedSecret;
    process.env.URSA_URL = savedUrl;
    process.env.NODE_ENV = savedEnv;
    console.warn = savedWarn;
  });

  test("returns null when URSA_AUTH_SECRET is missing or too short", () => {
    process.env.NODE_ENV = "production";
    process.env.URSA_URL = "https://ursa.example.com";
    process.env.URSA_AUTH_SECRET = "";
    expect(oauthConfig()).toBeNull();

    process.env.URSA_AUTH_SECRET = "short-secret";
    expect(oauthConfig()).toBeNull();
  });

  test("returns null in production without URSA_URL and logs once", () => {
    const warnings: unknown[][] = [];
    console.warn = (...args: unknown[]) => {
      warnings.push(args);
    };
    process.env.NODE_ENV = "production";
    process.env.URSA_AUTH_SECRET = VALID_SECRET;
    process.env.URSA_URL = "";

    expect(oauthConfig()).toBeNull();
    expect(oauthConfig()).toBeNull();
    expect(warnings).toHaveLength(1);
    expect(String(warnings[0]?.[0])).toContain("URSA_URL");
  });

  test("uses URSA_URL origin in production and strips trailing slash", () => {
    process.env.NODE_ENV = "production";
    process.env.URSA_AUTH_SECRET = VALID_SECRET;
    process.env.URSA_URL = "  https://ursa.example.com/some/path/  ";

    expect(oauthConfig()).toEqual({
      url: "https://ursa.example.com",
      secret: VALID_SECRET,
      resource: "https://ursa.example.com/mcp",
    });
  });

  test("falls back to http://localhost:3000 in development without URSA_URL", () => {
    process.env.NODE_ENV = "development";
    process.env.URSA_AUTH_SECRET = VALID_SECRET;
    delete process.env.URSA_URL;

    expect(oauthConfig()).toEqual({
      url: "http://localhost:3000",
      secret: VALID_SECRET,
      resource: "http://localhost:3000/mcp",
    });
  });

  test("uses URSA_URL in development when provided", () => {
    process.env.NODE_ENV = "development";
    process.env.URSA_AUTH_SECRET = VALID_SECRET;
    process.env.URSA_URL = "http://127.0.0.1:3100/";

    expect(oauthConfig()).toEqual({
      url: "http://127.0.0.1:3100",
      secret: VALID_SECRET,
      resource: "http://127.0.0.1:3100/mcp",
    });
  });
});
