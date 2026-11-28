import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  communicationPermissionCodes,
  getInitialCommunicationPermissionGrants,
  getParentCommunicationPermissionGrants,
} from "./communication-permissions.ts";
import { hasPermission, type PermissionCheck, type RoleCode } from "./permissions.ts";

const organizationScope = { type: "organization", id: "epr" } as const;
const editionScope = { type: "edition", id: "edition-1" } as const;
const anotherEditionScope = { type: "edition", id: "edition-2" } as const;

function check(
  role: RoleCode,
  permission: string,
  scope: typeof organizationScope | typeof editionScope,
  grants = getInitialCommunicationPermissionGrants(scope),
): PermissionCheck {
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
    grants,
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("initial communication permissions", () => {
  it("allows bureau roles to create internal threads and targeted announcements", () => {
    for (const role of ["PRES", "SG", "TG", "VP", "ORG", "BUR"] as const) {
      assert.equal(
        hasPermission(
          check(role, communicationPermissionCodes.createThreads, editionScope),
        ),
        true,
      );
      assert.equal(
        hasPermission(
          check(
            role,
            communicationPermissionCodes.createAnnouncements,
            editionScope,
          ),
        ),
        true,
      );
    }
  });

  it("limits instructors to reading and replying without thread creation or moderation", () => {
    for (const role of ["ENC_I", "ENC_E"] as const) {
      assert.equal(
        hasPermission(
          check(role, communicationPermissionCodes.readThreads, editionScope),
        ),
        true,
      );
      assert.equal(
        hasPermission(
          check(role, communicationPermissionCodes.replyToThreads, editionScope),
        ),
        true,
      );
      assert.equal(
        hasPermission(
          check(role, communicationPermissionCodes.createThreads, editionScope),
        ),
        false,
      );
      assert.equal(
        hasPermission(
          check(role, communicationPermissionCodes.moderateMessages, editionScope),
        ),
        false,
      );
    }
  });

  it("restricts moderation and thread management to the organizer and secretary/president roles", () => {
    for (const role of ["ORG", "PRES", "SG"] as const) {
      assert.equal(
        hasPermission(
          check(role, communicationPermissionCodes.moderateMessages, editionScope),
        ),
        true,
      );
    }
    for (const role of ["TG", "VP", "BUR", "MEM", "ADMIN_TECH"] as const) {
      assert.equal(
        hasPermission(
          check(role, communicationPermissionCodes.moderateMessages, editionScope),
        ),
        false,
      );
    }
  });

  it("allows parent request submission and own-status access only in the administrative channel", () => {
    const parentGrants = getParentCommunicationPermissionGrants(organizationScope);
    assert.equal(
      hasPermission(
        check(
          "PAR",
          communicationPermissionCodes.submitParentRequest,
          organizationScope,
          parentGrants,
        ),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check(
          "PAR",
          communicationPermissionCodes.readOwnParentRequests,
          organizationScope,
          parentGrants,
        ),
      ),
      true,
    );
    assert.deepEqual(
      getParentCommunicationPermissionGrants(editionScope),
      [],
    );
  });

  it("does not grant parents direct contact with instructors or access to other requests", () => {
    const parentGrants = getParentCommunicationPermissionGrants(organizationScope);
    assert.equal(
      hasPermission(
        check(
          "PAR",
          communicationPermissionCodes.readThreads,
          editionScope,
          [...parentGrants, ...getInitialCommunicationPermissionGrants(editionScope)],
        ),
      ),
      false,
    );
    assert.equal(
      hasPermission(
        check(
          "PAR",
          communicationPermissionCodes.manageParentRequests,
          organizationScope,
          parentGrants,
        ),
      ),
      false,
    );
  });

  it("keeps communication permissions scoped to the exact edition", () => {
    assert.equal(
      hasPermission({
        ...check(
          "ENC_I",
          communicationPermissionCodes.readThreads,
          editionScope,
        ),
        scope: anotherEditionScope,
      }),
      false,
    );
    assert.deepEqual(
      getInitialCommunicationPermissionGrants(organizationScope),
      [],
    );
  });
});
