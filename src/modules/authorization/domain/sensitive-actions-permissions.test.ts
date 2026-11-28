import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getSensitiveActionPermissionGrants,
  hasTemporaryTechnicalElevation,
  sensitiveActionPermissionCodes,
} from "./sensitive-actions-permissions.ts";
import { hasPermission, type PermissionCheck } from "./permissions.ts";

const editionScope = { type: "edition", id: "edition-1" } as const;
const organizationScope = { type: "organization", id: "epr" } as const;

function check(role: "ORG" | "PRES" | "SG" | "ENC_I" | "ENC_E" | "ADMIN_TECH", permission: string, scope: typeof editionScope | typeof organizationScope): PermissionCheck {
  return {
    userId: "user-1",
    permission,
    scope,
    assignments: [
      {
        userId: "user-1",
        role,
        scope,
        ...(role === "ENC_I" || role === "ENC_E"
          ? { validUntil: "2026-12-31" }
          : {}),
      },
    ],
    grants: getSensitiveActionPermissionGrants(scope),
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("sensitive action permissions", () => {
  it("allows routine validation and publication authorization to the organizer", () => {
    assert.equal(hasPermission(check("ORG", sensitiveActionPermissionCodes.validateRoutine, editionScope)), true);
    assert.equal(hasPermission(check("ORG", sensitiveActionPermissionCodes.authorizePedagogicalPublication, editionScope)), true);
  });

  it("allows affected pedagogical actors to publish only through the edition grant", () => {
    assert.equal(hasPermission(check("ENC_I", sensitiveActionPermissionCodes.publishPedagogicalResult, editionScope)), true);
    assert.equal(hasPermission(check("ENC_E", sensitiveActionPermissionCodes.publishPedagogicalResult, editionScope)), true);
    assert.equal(hasPermission(check("ORG", sensitiveActionPermissionCodes.publishPedagogicalResult, editionScope)), false);
  });

  it("limits institutional validation to President and Secretary General", () => {
    assert.equal(hasPermission(check("PRES", sensitiveActionPermissionCodes.validateInstitutional, organizationScope)), true);
    assert.equal(hasPermission(check("SG", sensitiveActionPermissionCodes.validateInstitutional, organizationScope)), true);
    assert.equal(hasPermission(check("ORG", sensitiveActionPermissionCodes.validateInstitutional, organizationScope)), false);
  });

  it("limits sensitive exports to organizer, President and Secretary General", () => {
    for (const role of ["ORG", "PRES", "SG"] as const) {
      assert.equal(hasPermission(check(role, sensitiveActionPermissionCodes.exportSensitiveData, editionScope)), true);
    }
    assert.equal(hasPermission(check("ADMIN_TECH", sensitiveActionPermissionCodes.exportSensitiveData, editionScope)), false);
  });

  it("allows temporary technical elevation only with approval and a future expiry", () => {
    assert.equal(hasTemporaryTechnicalElevation("ADMIN_TECH", ["PRES"], "2026-11-27T13:00:00Z", new Date("2026-11-27T12:00:00Z")), true);
    assert.equal(hasTemporaryTechnicalElevation("ADMIN_TECH", [], "2026-11-27T13:00:00Z", new Date("2026-11-27T12:00:00Z")), false);
    assert.equal(hasTemporaryTechnicalElevation("ADMIN_TECH", ["SG"], "2026-11-27T11:00:00Z", new Date("2026-11-27T12:00:00Z")), false);
  });
});
