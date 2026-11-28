import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canSynchronizeOperation,
  isValidClientOperationId,
  syncPermissionCodes,
  type SyncDeviceAuthorization,
} from "./sync-permissions.ts";
import { type PermissionCheck } from "./permissions.ts";

const editionScope = { type: "edition", id: "edition-1" } as const;
const operation = {
  clientOperationId: "8a49dd76-9e83-4d1f-98dc-587c617bf816",
  scope: editionScope,
} as const;
const authorizedDevice: SyncDeviceAuthorization = {
  ownerUserId: "user-1",
  authorized: true,
};

function check(permission: string, allowed: boolean): PermissionCheck {
  return {
    userId: "user-1",
    permission,
    scope: editionScope,
    assignments: [
      {
        userId: "user-1",
        role: "ORG",
        scope: editionScope,
      },
    ],
    grants: allowed
      ? [
          {
            role: "ORG",
            permission,
            scope: editionScope,
            scopeMode: "exact",
            effect: "allow",
          },
        ]
      : [],
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("initial sync permissions", () => {
  it("revalidates permission, device ownership, scope, and client operation ID", () => {
    for (const permission of Object.values(syncPermissionCodes)) {
      assert.equal(
        canSynchronizeOperation(check(permission, true), authorizedDevice, operation),
        true,
      );
    }

    assert.equal(
      canSynchronizeOperation(
        check(syncPermissionCodes.recordAttendanceOffline, false),
        authorizedDevice,
        operation,
      ),
      false,
    );
    assert.equal(
      canSynchronizeOperation(check("projects.editions.publish", true), authorizedDevice, operation),
      false,
    );
  });

  it("rejects unauthorized, revoked, or differently owned devices", () => {
    const permissionCheck = check(syncPermissionCodes.recordAttendanceOffline, true);
    assert.equal(
      canSynchronizeOperation(
        permissionCheck,
        { ...authorizedDevice, authorized: false },
        operation,
      ),
      false,
    );
    assert.equal(
      canSynchronizeOperation(
        permissionCheck,
        { ...authorizedDevice, revokedAt: "2026-11-27T10:00:00.000Z" },
        operation,
      ),
      false,
    );
    assert.equal(
      canSynchronizeOperation(
        permissionCheck,
        { ...authorizedDevice, ownerUserId: "user-2" },
        operation,
      ),
      false,
    );
  });

  it("rejects operation IDs and scopes that do not match the authorized command", () => {
    const permissionCheck = check(syncPermissionCodes.recordAttendanceOffline, true);
    assert.equal(
      canSynchronizeOperation(permissionCheck, authorizedDevice, {
        ...operation,
        clientOperationId: "not-a-uuid",
      }),
      false,
    );
    assert.equal(
      canSynchronizeOperation(permissionCheck, authorizedDevice, {
        ...operation,
        scope: { type: "edition", id: "edition-2" },
      }),
      false,
    );
  });

  it("validates UUID client operation identifiers", () => {
    assert.equal(isValidClientOperationId(operation.clientOperationId), true);
    assert.equal(isValidClientOperationId("1234"), false);
    assert.equal(isValidClientOperationId(" "), false);
  });
});
