import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canManageOwnNotificationResource,
  getInitialNotificationPermissionGrants,
  notificationPermissionCodes,
} from "./notification-permissions.ts";
import { hasPermission, type PermissionCheck, type RoleCode } from "./permissions.ts";

const organizationScope = { type: "organization", id: "epr" } as const;
const editionScope = { type: "edition", id: "edition-1" } as const;

function check(role: RoleCode, permission: string): PermissionCheck {
  return {
    userId: "user-1",
    permission,
    scope: organizationScope,
    assignments: [
      {
        userId: "user-1",
        role,
        scope: organizationScope,
        ...(role === "ENC_I" || role === "ENC_E" || role === "COL"
          ? { validUntil: "2026-12-31" }
          : {}),
      },
    ],
    grants: getInitialNotificationPermissionGrants(organizationScope),
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("initial notification permissions", () => {
  it("allows all signed-in roles to read their own notifications and manage personal preferences", () => {
    const roles = [
      "PRES",
      "SG",
      "TG",
      "VP",
      "ORG",
      "BUR",
      "MEM",
      "ENC_I",
      "ENC_E",
      "COL",
      "PAR",
      "STU",
      "ADMIN_TECH",
    ] as const;

    for (const role of roles) {
      for (const permission of [
        notificationPermissionCodes.readOwnNotifications,
        notificationPermissionCodes.manageOwnPreferences,
        notificationPermissionCodes.manageOwnPushSubscriptions,
      ]) {
        assert.equal(hasPermission(check(role, permission)), true);
      }
    }
  });

  it("requires the resource owner to match the authenticated user", () => {
    assert.equal(canManageOwnNotificationResource("user-1", "user-1"), true);
    assert.equal(canManageOwnNotificationResource("user-1", "user-2"), false);
    assert.equal(canManageOwnNotificationResource("", ""), false);
    assert.equal(canManageOwnNotificationResource("user-1", " "), false);
  });

  it("does not grant authority to dispatch notifications or activate external channels", () => {
    for (const role of ["ORG", "SG", "ADMIN_TECH"] as const) {
      assert.equal(hasPermission(check(role, "notifications.dispatch")), false);
      assert.equal(
        hasPermission(check(role, "notifications.channels.activate_external")),
        false,
      );
      assert.equal(
        hasPermission(check(role, "notifications.deliveries.read_all")),
        false,
      );
    }
  });

  it("keeps personal preference permissions at organization scope", () => {
    assert.equal(
      hasPermission({
        ...check("MEM", notificationPermissionCodes.manageOwnPreferences),
        scope: editionScope,
      }),
      false,
    );
    assert.deepEqual(
      getInitialNotificationPermissionGrants(editionScope),
      [],
    );
  });
});
