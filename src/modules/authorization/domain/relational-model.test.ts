import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  firstLotEntities,
  firstLotRelations,
  findDuplicateEntityNames,
  findMissingLinkEntities,
  secondLotEntities,
  secondLotRelations,
  finalLotEntities,
  finalLotRelations,
  consolidatedEntities,
  consolidatedRelations,
  findDanglingRelations,
} from "./relational-model.ts";

describe("first relational lot", () => {
  it("builds a complete ERD registry without dangling relations", () => {
    assert.ok(consolidatedEntities.length >= 45);
    assert.ok(consolidatedRelations.length >= 40);
    assert.deepEqual(
      findDanglingRelations(consolidatedEntities, consolidatedRelations),
      [],
    );
  });

  it("does not duplicate entities across relational lots", () => {
    assert.deepEqual(findDuplicateEntityNames(consolidatedEntities), []);
  });

  it("uses UUID primary keys and explicit entity names", () => {
    assert.ok(firstLotEntities.length >= 10);
    assert.equal(firstLotEntities.every((entity) => entity.primaryKey === "uuid"), true);
    assert.equal(findDuplicateEntityNames(firstLotEntities).length, 0);
  });

  it("uses explicit link entities for all many-to-many relations", () => {
    assert.deepEqual(findMissingLinkEntities(firstLotRelations), []);

    for (const relation of firstLotRelations) {
      if (relation.cardinality === "N:N") {
        assert.ok(relation.linkEntity);
      }
    }
  });

  it("does not duplicate the source of truth for student edition membership", () => {
    const registrationRelations = firstLotRelations.filter(
      (relation) =>
        relation.from === "projects.edition" &&
        relation.to === "students.registration",
    );

    assert.equal(registrationRelations.length, 1);
    assert.equal(registrationRelations[0].sourceOfTruth, "students.registration");
  });

  it("distinguishes student central dossier from edition registration", () => {
    assert.equal(
      firstLotEntities.some((entity) => entity.entity === "students.student"),
      true,
    );
    assert.equal(
      firstLotEntities.some((entity) => entity.entity === "students.registration"),
      true,
    );
  });

  it("defines the operational entities of the second relational lot", () => {
    assert.ok(secondLotEntities.length >= 15);
    assert.equal(secondLotEntities.every((entity) => entity.primaryKey === "uuid"), true);
    assert.equal(findDuplicateEntityNames(secondLotEntities).length, 0);
  });

  it("preserves one source of truth for financial movements", () => {
    const financialRelations = secondLotRelations.filter(
      (relation) => relation.to === "finance.financial_transaction",
    );

    assert.ok(financialRelations.length >= 2);
    assert.equal(
      financialRelations.every(
        (relation) => relation.sourceOfTruth === "finance.financial_transaction",
      ),
      true,
    );
  });

  it("keeps historical attendance and assignment records separate", () => {
    assert.equal(
      secondLotRelations.some(
        (relation) =>
          relation.from === "attendance.attendance_record" &&
          relation.to === "attendance.record_history",
      ),
      true,
    );
    assert.equal(
      secondLotRelations.some(
        (relation) =>
          relation.from === "hr.instructor_assignment" &&
          relation.to === "hr.instructor_assignment_history",
      ),
      true,
    );
  });

  it("keeps all second-lot many-to-many relations explicit", () => {
    assert.deepEqual(findMissingLinkEntities(secondLotRelations), []);
  });

  it("defines the final operational entities", () => {
    assert.ok(finalLotEntities.length >= 18);
    assert.equal(finalLotEntities.every((entity) => entity.primaryKey === "uuid"), true);
    assert.equal(findDuplicateEntityNames(finalLotEntities).length, 0);
  });

  it("keeps minutes and message edits versioned", () => {
    assert.equal(
      finalLotRelations.some(
        (relation) =>
          relation.from === "governance.minutes" &&
          relation.to === "governance.minutes_version",
      ),
      true,
    );
    assert.equal(
      finalLotRelations.some(
        (relation) =>
          relation.from === "communication.message" &&
          relation.to === "communication.message_version",
      ),
      true,
    );
  });

  it("separates secret ballot participation from vote choice", () => {
    assert.equal(
      finalLotEntities.some(
        (entity) => entity.entity === "governance.vote_participation",
      ),
      true,
    );
    assert.equal(
      finalLotRelations.some(
        (relation) =>
          relation.from === "governance.vote" &&
          relation.to === "governance.vote_participation",
      ),
      true,
    );
  });

  it("keeps audit logs immutable and sync operations idempotent", () => {
    const audit = finalLotEntities.find((entity) => entity.entity === "audit.audit_log");
    assert.equal(audit?.softDelete, false);
    const operation = finalLotEntities.find((entity) => entity.entity === "sync.sync_operation");
    assert.equal(operation?.businessKey, "client_operation_id");
  });

  it("uses explicit links for all final many-to-many relations", () => {
    assert.deepEqual(findMissingLinkEntities(finalLotRelations), []);
  });

  it("keeps all important relations on soft delete or restricted deletion", () => {
    assert.equal(
      firstLotRelations.every(
        (relation) => relation.deleteBehavior !== "cascade",
      ),
      true,
    );
  });
});
