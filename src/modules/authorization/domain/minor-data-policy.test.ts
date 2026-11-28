import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canAccessMinorData,
  isPhysicalDeletionAllowed,
  minorDataRetentionPolicy,
} from "./minor-data-policy.ts";

describe("minor data policy", () => {
  it("uses the confirmed provisional retention periods", () => {
    assert.equal(minorDataRetentionPolicy.activeRetentionYears, 1);
    assert.equal(minorDataRetentionPolicy.archiveRetentionYears, 3);
    assert.equal(minorDataRetentionPolicy.anonymizationRequiredAfterVerification, true);
    assert.equal(minorDataRetentionPolicy.legalReviewRequired, true);
  });

  it("forbids physical deletion for protected domains", () => {
    assert.equal(isPhysicalDeletionAllowed("finance"), false);
    assert.equal(isPhysicalDeletionAllowed("governance"), false);
    assert.equal(isPhysicalDeletionAllowed("audit"), false);
  });

  it("restricts parent access to verified guardian relationships", () => {
    assert.equal(canAccessMinorData("PAR", true, false), true);
    assert.equal(canAccessMinorData("PAR", false, false), false);
  });

  it("allows affected instructors and bureau roles under the retention policy", () => {
    assert.equal(canAccessMinorData("ENC_I", false, true), true);
    assert.equal(canAccessMinorData("ENC_I", false, false), false);
    assert.equal(canAccessMinorData("PRES", false, false), true);
  });
});
