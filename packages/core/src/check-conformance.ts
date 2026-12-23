import { describe, expect, test } from "bun:test";
import type { CheckEngine } from "./check";
import { t } from "./datatype";
import { entity } from "./entity";
import { MissingRequestValueError } from "./error";
import { fn } from "./fn";
import { policies } from "./policies";
import { compileSchema, type Schema } from "./schema";
import type { AttributeRecord, AttributeValue, EntityRef, Tuple } from "./storage";

// A reusable battery any engine implementation (TS now, Rust later) must pass.
// The caller supplies how to build & seed a concrete engine; the cases live here.

export interface Seed {
  tuples: Tuple[];
  attributes: AttributeRecord[];
}

export type EngineFactory = (
  schema: Schema,
  seed: Seed,
) => CheckEngine | Promise<CheckEngine>;

interface CheckCase {
  name: string;
  actor: EntityRef;
  action: string;
  resource: EntityRef;
  context?: Record<string, AttributeValue>;
  expect: boolean;
}

function buildFixture(): Schema {
  const User = entity("user");
  // member can be a user OR another group's members (nested usersets).
  const Group = entity("group", {
    relations: { member: [User, () => Group.member] },
  });
  const Org = entity("org", {
    attributes: { suspended: t.boolean() },
    relations: {
      admin: User,
      member: User,
      administrator: [User, Group.member], // direct users or a group's members
    },
  });
  const Doc = entity("doc", {
    attributes: { level: t.number(), regions: t.array(t.string()) },
    relations: { owner: User },
  });
  const Repo = entity("repo", {
    relations: { parent: Org, owner: User },
  });

  // slice 4: a reusable predicate, inlined at compile time
  const withinBudget = fn.define({
    name: "within_budget",
    params: { doc: Doc, cap: t.number() },
    body: ({ doc, cap }) => doc.level.lte(cap),
  });

  return compileSchema({
    entities: [User, Group, Org, Doc, Repo],
    policies: policies()
      .allow(User, "view", Org, { if: (_, o) => o.member.or(o.admin) })
      .allow(User, "edit", Org, { if: (_, o) => o.admin })
      .deny(User, "view", Org, { if: (_, o) => o.suspended })
      .allow(User, "admin", Org, { if: (_, o) => o.administrator }) // userset expansion
      // unknown: `suspended` may never have been set
      .allow(User, "post", Org, { if: (_, o) => o.member.and(o.suspended.not()) })
      .allow(User, "browse", Repo, { if: (_, r) => r.parent.can("view") })
      .allow(User, "report", Repo, { if: (_, r) => r.parent.can("view").not() })
      .allow(User, "appeal", Org, { if: (_, o) => o.member.or(o.suspended) })
      .allow(User, "view", Doc, { if: (_, d) => d.owner })
      .allow(User, "read", Doc, {
        data: { clearance: t.number() },
        if: (_, d, { data }) => d.level.lte(data.clearance),
      })
      // multi-hop traversal: repo → parent org → admin/member membership
      .allow(User, "edit", Repo, { if: (_, r) => r.parent.admin.or(r.owner) })
      .allow(User, "view", Repo, { if: (_, r) => r.parent.member.or(r.owner) })
      // slice 3: a composable permission + cross-entity `.can` references
      .allow(User, "approval", Org, { if: (_, o) => o.administrator })
      .allow(User, "manage", Org, { if: (_, o) => o.can("admin") })
      .allow(User, "loop", Org, { if: (_, o) => o.can("loop") }) // self-cycle
      .allow(User, "release", Repo, {
        if: (_, r) => r.owner.or(r.parent.can("approval")),
      })
      // slice 4: a condition built from an inlined function call
      .allow(User, "audit", Doc, {
        data: { cap: t.number() },
        if: (_, d, { data }) =>
          d.owner.or(withinBudget({ doc: d, cap: data.cap })),
      })
      // slice 4b: array attribute + `.in`
      .allow(User, "access", Doc, {
        data: { region: t.string() },
        if: (_, d, { data }) => data.region.in(d.regions),
      }),
  });
}

const u = (id: string): EntityRef => ({ type: "user", id });
const org = (id: string): EntityRef => ({ type: "org", id });
const doc = (id: string): EntityRef => ({ type: "doc", id });
const group = (id: string): EntityRef => ({ type: "group", id });
const repo = (id: string): EntityRef => ({ type: "repo", id });

const seed: Seed = {
  tuples: [
    { entity: org("acme"), relation: "member", subject: u("alice") },
    { entity: org("acme"), relation: "admin", subject: u("bob") },
    { entity: org("evil"), relation: "member", subject: u("alice") },
    // initech never said whether it's suspended
    { entity: org("initech"), relation: "member", subject: u("alice") },
    { entity: repo("r2"), relation: "parent", subject: org("initech") },
    { entity: doc("d1"), relation: "owner", subject: u("carol") },
    // groups: dave is direct; the eng group also contains the sub group's members
    { entity: group("eng"), relation: "member", subject: u("dave") },
    { entity: group("eng"), relation: "member", subject: { type: "group", id: "sub", relation: "member" } },
    { entity: group("sub"), relation: "member", subject: u("erin") },
    // org administrators: a direct user, and the eng group's members (userset)
    { entity: org("acme"), relation: "administrator", subject: u("frank") },
    { entity: org("acme"), relation: "administrator", subject: { type: "group", id: "eng", relation: "member" } },
    // repo r1 lives under acme, owned by carol
    { entity: repo("r1"), relation: "parent", subject: org("acme") },
    { entity: repo("r1"), relation: "owner", subject: u("carol") },
  ],
  attributes: [
    { entity: org("acme"), values: { suspended: false } },
    { entity: org("evil"), values: { suspended: true } },
    { entity: doc("d1"), values: { level: 3, regions: ["us", "eu"] } },
  ],
};

const cases: CheckCase[] = [
  // direct membership (union of relations)
  { name: "member can view org", actor: u("alice"), action: "view", resource: org("acme"), expect: true },
  { name: "admin can view org", actor: u("bob"), action: "view", resource: org("acme"), expect: true },
  { name: "stranger cannot view org", actor: u("carol"), action: "view", resource: org("acme"), expect: false },
  // single-relation rule
  { name: "admin can edit org", actor: u("bob"), action: "edit", resource: org("acme"), expect: true },
  { name: "member cannot edit org", actor: u("alice"), action: "edit", resource: org("acme"), expect: false },
  // deny-overrides via a boolean attribute
  { name: "deny-overrides: member denied on suspended org", actor: u("alice"), action: "view", resource: org("evil"), expect: false },
  // membership on a different entity
  { name: "owner can view doc", actor: u("carol"), action: "view", resource: doc("d1"), expect: true },
  { name: "non-owner cannot view doc", actor: u("alice"), action: "view", resource: doc("d1"), expect: false },
  // default deny — no rule for the action
  { name: "default deny: undeclared action", actor: u("bob"), action: "delete", resource: org("acme"), expect: false },
  // attribute comparison against request context
  { name: "read allowed when clearance >= level", actor: u("carol"), action: "read", resource: doc("d1"), context: { clearance: 5 }, expect: true },
  { name: "read allowed when clearance == level", actor: u("carol"), action: "read", resource: doc("d1"), context: { clearance: 3 }, expect: true },
  { name: "read denied when clearance < level", actor: u("carol"), action: "read", resource: doc("d1"), context: { clearance: 2 }, expect: false },

  // ── slice 2: userset expansion ──
  { name: "userset: direct group member is admin", actor: u("dave"), action: "admin", resource: org("acme"), expect: true },
  { name: "userset: nested group member is admin", actor: u("erin"), action: "admin", resource: org("acme"), expect: true },
  { name: "userset: direct-user admin target", actor: u("frank"), action: "admin", resource: org("acme"), expect: true },
  { name: "userset: outsider is not admin", actor: u("carol"), action: "admin", resource: org("acme"), expect: false },

  // ── slice 2: multi-hop traversal ──
  { name: "traversal: parent's admin can edit repo", actor: u("bob"), action: "edit", resource: repo("r1"), expect: true },
  { name: "traversal: owner can edit repo", actor: u("carol"), action: "edit", resource: repo("r1"), expect: true },
  { name: "traversal: parent's member (non-admin) cannot edit repo", actor: u("alice"), action: "edit", resource: repo("r1"), expect: false },
  { name: "traversal: parent's member can view repo", actor: u("alice"), action: "view", resource: repo("r1"), expect: true },
  { name: "traversal: outsider cannot view repo", actor: u("dave"), action: "view", resource: repo("r1"), expect: false },

  // ── slice 3: `.can` recursion ──
  { name: "can (self-resource): administrator can manage org", actor: u("dave"), action: "manage", resource: org("acme"), expect: true },
  { name: "can (self-resource): outsider cannot manage org", actor: u("carol"), action: "manage", resource: org("acme"), expect: false },
  { name: "can (cross-entity): admin-via-userset can release repo", actor: u("dave"), action: "release", resource: repo("r1"), expect: true },
  { name: "can (cross-entity): direct-admin target can release repo", actor: u("frank"), action: "release", resource: repo("r1"), expect: true },
  { name: "can (cross-entity): owner can release repo", actor: u("carol"), action: "release", resource: repo("r1"), expect: true },
  { name: "can (cross-entity): member (non-admin) cannot release repo", actor: u("alice"), action: "release", resource: repo("r1"), expect: false },
  { name: "can cycle terminates and denies", actor: u("dave"), action: "loop", resource: org("acme"), expect: false },

  // ── slice 4: inlined functions ──
  { name: "fn: owner can audit doc", actor: u("carol"), action: "audit", resource: doc("d1"), context: { cap: 2 }, expect: true },
  { name: "fn: within-budget can audit doc", actor: u("alice"), action: "audit", resource: doc("d1"), context: { cap: 5 }, expect: true },
  { name: "fn: over-budget cannot audit doc", actor: u("alice"), action: "audit", resource: doc("d1"), context: { cap: 2 }, expect: false },

  // ── slice 4b: array `.in` ──
  { name: "in: region in allowed list", actor: u("alice"), action: "access", resource: doc("d1"), context: { region: "us" }, expect: true },
  { name: "in: region not in allowed list", actor: u("alice"), action: "access", resource: doc("d1"), context: { region: "jp" }, expect: false },

  // ── missing attributes are unknown ──
  { name: "unknown: deny fires when its attribute was never set", actor: u("alice"), action: "view", resource: org("initech"), expect: false },
  { name: "unknown: not() of a missing attribute doesn't grant", actor: u("alice"), action: "post", resource: org("initech"), expect: false },
  { name: "unknown: not() grants once the attribute is false", actor: u("alice"), action: "post", resource: org("acme"), expect: true },
  { name: "unknown: true or unknown is true", actor: u("alice"), action: "appeal", resource: org("initech"), expect: true },
  { name: "unknown: goes through .can", actor: u("alice"), action: "browse", resource: repo("r2"), expect: false },
  { name: "unknown: not() of an unknown .can doesn't grant", actor: u("alice"), action: "report", resource: repo("r2"), expect: false },
];

export function runCheckConformance(label: string, makeEngine: EngineFactory): void {
  describe(`check conformance — ${label}`, () => {
    const schema = buildFixture();
    for (const c of cases) {
      test(c.name, async () => {
        const engine = await makeEngine(schema, seed);
        expect(await engine.check(c.actor, c.action, c.resource, c.context)).toBe(
          c.expect,
        );
      });
    }

    test("a missing declared request value is an error", async () => {
      const engine = await makeEngine(schema, seed);
      // Even for the owner, whom the rule would let through without it.
      await expect(engine.check(u("carol"), "audit", doc("d1"))).rejects.toThrow(
        MissingRequestValueError,
      );
    });
  });
}
