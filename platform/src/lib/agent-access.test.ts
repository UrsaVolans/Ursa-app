import { describe, expect, test } from "bun:test";
import {
  modeOf,
  offeredModes,
  REQUESTED_SCOPES,
  scopesFor,
  unsignedAuthorizeQuery,
} from "./agent-access";

describe("agent access modes", () => {
  test("no access without read permission", () => {
    expect(modeOf([])).toBeUndefined();
    expect(modeOf(["ursa:write"])).toBeUndefined();
    expect(modeOf(["ursa:read", "offline_access"])).toBe("read");
    expect(modeOf(["ursa:read", "ursa:write"])).toBe("write");
  });

  test("read-only does not grant write permission", () => {
    expect(scopesFor("read", REQUESTED_SCOPES)).toEqual(["ursa:read", "offline_access"]);
    expect(scopesFor("write", REQUESTED_SCOPES)).toEqual([...REQUESTED_SCOPES]);
  });

  test("offers only what the agent requested", () => {
    expect(offeredModes(REQUESTED_SCOPES)).toEqual(["read", "write"]);
    expect(offeredModes(["ursa:read"])).toEqual(["read"]);
    expect(offeredModes(["openid"])).toEqual([]);
  });

  test("post-login query strips signature and prompt=login", () => {
    const query = unsignedAuthorizeQuery("?client_id=a&state=s&exp=1&sig=x&ba_iat=2&prompt=login");
    expect(query).toBe("client_id=a&state=s");
    expect(unsignedAuthorizeQuery("?client_id=a&prompt=login+consent")).toBe(
      "client_id=a&prompt=consent",
    );
  });
});
