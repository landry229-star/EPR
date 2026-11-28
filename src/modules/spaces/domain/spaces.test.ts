import assert from "node:assert/strict";
import test from "node:test";
import {
  isSpaceRoleCode,
  getSpaceModules,
  spaceDefinitions,
  spaceRoleCodes,
} from "./spaces.ts";

test("each supported role has its own space", () => {
  assert.equal(Object.keys(spaceDefinitions).length, spaceRoleCodes.length);
  for (const roleCode of spaceRoleCodes) {
    assert.ok(spaceDefinitions[roleCode].title.startsWith("Espace "));
    assert.ok(spaceDefinitions[roleCode].modules.length > 0);
  }
});

test("the role guard rejects unknown role codes", () => {
  assert.equal(isSpaceRoleCode("ORG"), true);
  assert.equal(isSpaceRoleCode("ROOT"), false);
});

test("unfinished modules cannot be opened as if they were implemented", () => {
  for (const definition of Object.values(spaceDefinitions)) {
    for (const module of definition.modules) {
      if (module.href === null) {
        assert.ok(module.title.length > 0);
        assert.ok(module.description.length > 0);
      }
    }
  }
});

test("available modules are limited to the selected role context", () => {
  const organizerProjectModules = getSpaceModules("ORG", "project");
  assert.ok(organizerProjectModules.some((module) => module.id === "projects"));
  assert.deepEqual(
    organizerProjectModules.filter((module) => module.href !== null).map((module) => module.id),
    ["projects"],
  );

  const organizerEditionModules = getSpaceModules("ORG", "edition");
  assert.ok(organizerEditionModules.some((module) => module.id === "students"));
  assert.ok(organizerEditionModules.some((module) => module.id === "finance"));

  const instructorGroupModules = getSpaceModules("ENC_I", "group");
  assert.ok(instructorGroupModules.some((module) => module.id === "pedagogy"));

  const presidentProjectModules = getSpaceModules("PRES", "project");
  assert.ok(!presidentProjectModules.some((module) => module.id === "presidency"));

  const presidentOrganizationModules = getSpaceModules("PRES", "organization");
  assert.ok(presidentOrganizationModules.some((module) => module.id === "presidency"));
  assert.ok(presidentOrganizationModules.some((module) => module.id === "reports"));
  assert.equal(presidentOrganizationModules.find((module) => module.id === "reports")?.href, "/dashboard/presidency/reports");

  const vicePresidentEditionModules = getSpaceModules("VP", "edition");
  assert.ok(vicePresidentEditionModules.some((module) => module.id === "financial-inspection"));
  assert.ok(vicePresidentEditionModules.some((module) => module.id === "inspection-advances"));
  assert.ok(vicePresidentEditionModules.some((module) => module.id === "inspection-history"));
  assert.ok(!getSpaceModules("VP", "organization").some((module) => module.id === "financial-inspection"));

  const secretaryModules = getSpaceModules("SG", "organization");
  assert.ok(secretaryModules.some((module) => module.id === "meetings"));
  assert.ok(secretaryModules.some((module) => module.id === "decisions"));
  assert.ok(secretaryModules.some((module) => module.id === "requests"));
  assert.ok(secretaryModules.some((module) => module.id === "archives"));
  assert.ok(!secretaryModules.some((module) => module.id === "financial-approvals"));
  assert.ok(!getSpaceModules("SG", "project").some((module) => module.id === "meetings"));

  const treasurerModules = getSpaceModules("TG", "edition");
  assert.ok(treasurerModules.some((module) => module.id === "treasury"));
  assert.ok(treasurerModules.some((module) => module.id === "treasury-payments"));
  assert.ok(treasurerModules.some((module) => module.id === "treasury-expenses"));
  assert.ok(treasurerModules.some((module) => module.id === "treasury-advances"));
  assert.ok(treasurerModules.some((module) => module.id === "treasury-budgets"));
  assert.ok(treasurerModules.some((module) => module.id === "treasury-closures"));
  assert.ok(!getSpaceModules("TG", "organization").some((module) => module.id.startsWith("treasury")));
  assert.ok(getSpaceModules("PRES", "edition").some((module) => module.id === "financial-approvals"));
  assert.ok(getSpaceModules("SG", "edition").some((module) => module.id === "financial-approvals"));
  assert.ok(getSpaceModules("VP", "edition").some((module) => module.id === "financial-closure"));
  assert.ok(!getSpaceModules("VP", "edition").some((module) => module.id === "financial-approvals"));
});
