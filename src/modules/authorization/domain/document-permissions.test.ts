import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  documentPermissionCodes,
  getFinancialDocumentPermissionGrants,
  getInitialDocumentPermissionGrants,
} from "./document-permissions.ts";
import { hasPermission, type PermissionCheck, type RoleCode } from "./permissions.ts";

const projectScope = { type: "project", id: "project-1" } as const;
const editionScope = { type: "edition", id: "edition-1" } as const;
const anotherEditionScope = { type: "edition", id: "edition-2" } as const;

function check(
  role: RoleCode,
  permission: string,
  scope: typeof projectScope | typeof editionScope,
  grants = getInitialDocumentPermissionGrants(scope),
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

describe("initial document permissions", () => {
  it("allows document uploads and versioning only to responsible staff", () => {
    for (const role of ["SG", "ORG", "ENC_I", "ENC_E"] as const) {
      assert.equal(
        hasPermission(
          check(role, documentPermissionCodes.uploadDocument, editionScope),
        ),
        true,
      );
      assert.equal(
        hasPermission(
          check(role, documentPermissionCodes.createVersion, editionScope),
        ),
        true,
      );
    }

    for (const role of ["TG", "VP", "BUR", "MEM", "PAR", "ADMIN_TECH"] as const) {
      assert.equal(
        hasPermission(
          check(role, documentPermissionCodes.uploadDocument, editionScope),
        ),
        false,
      );
    }
  });

  it("separates document preparation from validation", () => {
    for (const role of ["SG", "PRES"] as const) {
      assert.equal(
        hasPermission(
          check(role, documentPermissionCodes.validateDocument, editionScope),
        ),
        true,
      );
    }

    for (const role of ["ORG", "TG", "VP", "ENC_I", "ENC_E"] as const) {
      assert.equal(
        hasPermission(
          check(role, documentPermissionCodes.validateDocument, editionScope),
        ),
        false,
      );
    }
  });

  it("allows financial-document access only to finance roles", () => {
    const financialGrants = getFinancialDocumentPermissionGrants(editionScope);
    for (const role of ["TG", "VP", "PRES", "SG"] as const) {
      assert.equal(
        hasPermission(
          check(
            role,
            documentPermissionCodes.readLinkedDocument,
            editionScope,
            financialGrants,
          ),
        ),
        true,
      );
    }
    for (const role of ["ORG", "BUR", "ENC_I", "MEM", "PAR"] as const) {
      assert.equal(
        hasPermission(
          check(
            role,
            documentPermissionCodes.readLinkedDocument,
            editionScope,
            financialGrants,
          ),
        ),
        false,
      );
    }
  });

  it("does not grant parent access through role permissions alone", () => {
    assert.equal(
      hasPermission(
        check("PAR", documentPermissionCodes.readLinkedDocument, editionScope),
      ),
      false,
    );
    assert.equal(
      hasPermission(
        check(
          "PAR",
          documentPermissionCodes.readLinkedDocument,
          editionScope,
          getFinancialDocumentPermissionGrants(editionScope),
        ),
      ),
      false,
    );
  });

  it("requires server-side authorization before issuing a temporary signed URL", () => {
    for (const role of ["SG", "ORG", "TG", "VP", "PRES", "ENC_I", "ENC_E"] as const) {
      assert.equal(
        hasPermission(
          check(role, documentPermissionCodes.createSignedUrl, editionScope),
        ),
        false,
      );
    }
  });

  it("keeps document grants scoped to the exact project or edition", () => {
    assert.equal(
      hasPermission({
        ...check("SG", documentPermissionCodes.uploadDocument, editionScope),
        scope: anotherEditionScope,
      }),
      false,
    );
    assert.deepEqual(
      getInitialDocumentPermissionGrants({
        type: "organization",
        id: "epr",
      }),
      [],
    );
  });
});
