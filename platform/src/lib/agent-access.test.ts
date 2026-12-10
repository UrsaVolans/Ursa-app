import { describe, expect, test } from "bun:test";
import {
  modeOf,
  offeredModes,
  REQUESTED_SCOPES,
  scopesFor,
  unsignedAuthorizeQuery,
} from "./agent-access";

describe("режимы доступа агента", () => {
  test("без права читать доступа нет", () => {
    expect(modeOf([])).toBeUndefined();
    expect(modeOf(["ursa:write"])).toBeUndefined();
    expect(modeOf(["ursa:read", "offline_access"])).toBe("read");
    expect(modeOf(["ursa:read", "ursa:write"])).toBe("write");
  });

  test("«только читать» не выдаёт права менять", () => {
    expect(scopesFor("read", REQUESTED_SCOPES)).toEqual(["ursa:read", "offline_access"]);
    expect(scopesFor("write", REQUESTED_SCOPES)).toEqual([...REQUESTED_SCOPES]);
  });

  test("предлагаем только то, что агент попросил", () => {
    expect(offeredModes(REQUESTED_SCOPES)).toEqual(["read", "write"]);
    expect(offeredModes(["ursa:read"])).toEqual(["read"]);
    expect(offeredModes(["openid"])).toEqual([]);
  });

  test("запрос после входа — без подписи и без prompt=login", () => {
    const query = unsignedAuthorizeQuery("?client_id=a&state=s&exp=1&sig=x&ba_iat=2&prompt=login");
    expect(query).toBe("client_id=a&state=s");
    expect(unsignedAuthorizeQuery("?client_id=a&prompt=login+consent")).toBe(
      "client_id=a&prompt=consent",
    );
  });
});
