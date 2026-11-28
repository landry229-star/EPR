import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hasPermission, type PermissionCheck } from "./permissions.ts";

const baseCheck: PermissionCheck = {
  userId: "user-1",
  permission: "projects.editions.read",
  scope: { type: "edition", id: "edition-1" },
  assignments: [
    {
      userId: "user-1",
      role: "ORG",
      scope: { type: "edition", id: "edition-1" },
    },
  ],
  grants: [
    {
      role: "ORG",
      permission: "projects.editions.read",
      scope: { type: "edition", id: "edition-1" },
      effect: "allow",
    },
  ],
  at: new Date("2026-11-27T12:00:00.000Z"),
};

describe("hasPermission", () => {
  it("allows an active role with an explicit grant in the exact scope", () => {
    assert.equal(hasPermission(baseCheck), true);
  });

  it("denies access when there is no explicit grant", () => {
    assert.equal(hasPermission({ ...baseCheck, grants: [] }), false);
  });

  it("denies access outside the assignment scope", () => {
    assert.equal(
      hasPermission({
        ...baseCheck,
        scope: { type: "edition", id: "edition-2" },
      }),
      false,
    );
  });

  it("denies access for another user's role assignment", () => {
    assert.equal(
      hasPermission({
        ...baseCheck,
        assignments: baseCheck.assignments.map((assignment) => ({
          ...assignment,
          userId: "user-2",
        })),
      }),
      false,
    );
  });

  it("denies access outside the assignment validity period", () => {
    assert.equal(
      hasPermission({
        ...baseCheck,
        assignments: [
          {
            ...baseCheck.assignments[0],
            validUntil: "2026-11-26",
          },
        ],
      }),
      false,
    );
  });

  it("gives an explicit deny precedence over an allow", () => {
    assert.equal(
      hasPermission({
        ...baseCheck,
        grants: [
          ...baseCheck.grants,
          { ...baseCheck.grants[0], effect: "deny" },
        ],
      }),
      false,
    );
  });

  it("allows descendants only when both the assignment and grant opt in", () => {
    const target = { type: "group", id: "group-1" } as const;
    const path = [
      { type: "organization", id: "org-1" },
      { type: "project", id: "project-1" },
      { type: "edition", id: "edition-1" },
      target,
    ] as const;
    const parentScope = { type: "project", id: "project-1" } as const;

    assert.equal(
      hasPermission({
        ...baseCheck,
        scope: target,
        trustedScopePath: path,
        assignments: [
          {
            ...baseCheck.assignments[0],
            scope: parentScope,
            scopeMode: "descendants",
          },
        ],
        grants: [
          {
            ...baseCheck.grants[0],
            scope: parentScope,
            scopeMode: "descendants",
          },
        ],
      }),
      true,
    );
  });

  it("does not inherit a permission unless both levels opt in", () => {
    const target = { type: "group", id: "group-1" } as const;
    const parentScope = { type: "project", id: "project-1" } as const;

    assert.equal(
      hasPermission({
        ...baseCheck,
        scope: target,
        trustedScopePath: [
          { type: "organization", id: "org-1" },
          parentScope,
          { type: "edition", id: "edition-1" },
          target,
        ],
        assignments: [
          {
            ...baseCheck.assignments[0],
            scope: parentScope,
            scopeMode: "descendants",
          },
        ],
        grants: [{ ...baseCheck.grants[0], scope: parentScope }],
      }),
      false,
    );
  });

  it("denies inherited permissions when the trusted scope path is invalid", () => {
    const target = { type: "group", id: "group-1" } as const;
    const parentScope = { type: "project", id: "project-1" } as const;
    const inheritedAssignment = {
      ...baseCheck.assignments[0],
      scope: parentScope,
      scopeMode: "descendants" as const,
    };
    const inheritedGrant = {
      ...baseCheck.grants[0],
      scope: parentScope,
      scopeMode: "descendants" as const,
    };

    assert.equal(
      hasPermission({
        ...baseCheck,
        scope: target,
        assignments: [inheritedAssignment],
        grants: [inheritedGrant],
      }),
      false,
    );
  });

  it("lets a descendant deny override an inherited allow", () => {
    const target = { type: "group", id: "group-1" } as const;
    const parentScope = { type: "project", id: "project-1" } as const;
    const path = [
      { type: "organization", id: "org-1" },
      parentScope,
      { type: "edition", id: "edition-1" },
      target,
    ] as const;

    assert.equal(
      hasPermission({
        ...baseCheck,
        scope: target,
        trustedScopePath: path,
        assignments: [
          {
            ...baseCheck.assignments[0],
            scope: parentScope,
            scopeMode: "descendants",
          },
        ],
        grants: [
          {
            ...baseCheck.grants[0],
            scope: parentScope,
            scopeMode: "descendants",
          },
          {
            ...baseCheck.grants[0],
            scope: target,
            effect: "deny",
          },
        ],
      }),
      false,
    );
  });

  it("denies access when an assignment has an invalid validity date", () => {
    assert.equal(
      hasPermission({
        ...baseCheck,
        assignments: [
          {
            ...baseCheck.assignments[0],
            validFrom: "2026-02-30",
          },
        ],
      }),
      false,
    );
  });

  it("denies instructor and collaborator assignments without an expiry date", () => {
    for (const role of ["ENC_I", "ENC_E", "COL"] as const) {
      assert.equal(
        hasPermission({
          ...baseCheck,
          assignments: [
            {
              ...baseCheck.assignments[0],
              role,
            },
          ],
        }),
        false,
      );
    }
  });

  it("denies access when the requested scope has no identifier", () => {
    assert.equal(
      hasPermission({
        ...baseCheck,
        scope: { type: "edition", id: " " },
      }),
      false,
    );
  });
});
