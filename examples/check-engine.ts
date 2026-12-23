// The check engine end to end (slices 1–2) against the real in-memory adapter.
//   run:  bun examples/check-engine.ts
import { compileSchema, createEngine, entity, fn, policies, t } from "@mntr/core";
import { MemoryStorage } from "@mntr/storage-memory";

// 1 ─ Model
const User = entity("user");
const Group = entity("group", {
  relations: { member: [User, () => Group.member] }, // nested usersets
});
const Org = entity("org", {
  attributes: { suspended: t.boolean() },
  relations: {
    admin: User,
    member: User,
    administrator: [User, Group.member], // direct users OR a group's members
  },
});
const Doc = entity("doc", {
  attributes: { level: t.number(), regions: t.array(t.string()) },
  relations: { owner: User },
});
const Repo = entity("repo", {
  relations: { parent: Org, owner: User },
});

// a reusable predicate, inlined at compile time
const withinBudget = fn.define({
  name: "within_budget",
  params: { doc: Doc, cap: t.number() },
  body: ({ doc, cap }) => doc.level.lte(cap),
});

const set = policies()
  .allow(User, "view", Org, { if: (_, o) => o.member.or(o.admin) })
  .deny(User, "view", Org, { if: (_, o) => o.suspended }) // deny-overrides
  .allow(User, "admin", Org, { if: (_, o) => o.administrator }) // userset expansion
  .allow(User, "read", Doc, {
    data: { clearance: t.number() },
    if: (_, d, { data }) => d.level.lte(data.clearance),
  })
  // multi-hop traversal: repo → parent org → admin/member
  .allow(User, "edit", Repo, { if: (_, r) => r.parent.admin.or(r.owner) })
  .allow(User, "view", Repo, { if: (_, r) => r.parent.member.or(r.owner) })
  // a composable permission, referenced cross-entity via `.can`
  .allow(User, "approval", Org, { if: (_, o) => o.administrator })
  .allow(User, "release", Repo, {
    if: (_, r) => r.owner.or(r.parent.can("approval")),
  })
  .allow(User, "audit", Doc, {
    data: { cap: t.number() },
    if: (_, d, { data }) => d.owner.or(withinBudget({ doc: d, cap: data.cap })),
  })
  .allow(User, "access", Doc, {
    data: { region: t.string() },
    if: (_, d, { data }) => data.region.in(d.regions),
  });

const schema = compileSchema({
  entities: [User, Group, Org, Doc, Repo],
  policies: set,
});

// 2 ─ Data
const storage = new MemoryStorage();
await storage.setSchema(schema);
await storage.writeTuples([
  {
    entity: { type: "org", id: "acme" },
    relation: "member",
    subject: { type: "user", id: "alice" },
  },
  {
    entity: { type: "org", id: "acme" },
    relation: "admin",
    subject: { type: "user", id: "bob" },
  },
  {
    entity: { type: "org", id: "evil" },
    relation: "member",
    subject: { type: "user", id: "alice" },
  },
  // initech never says whether it's suspended
  {
    entity: { type: "org", id: "initech" },
    relation: "member",
    subject: { type: "user", id: "alice" },
  },
  {
    entity: { type: "doc", id: "d1" },
    relation: "owner",
    subject: { type: "user", id: "carol" },
  },
  // groups (nested): eng contains dave + everyone in sub#member; sub contains erin
  {
    entity: { type: "group", id: "eng" },
    relation: "member",
    subject: { type: "user", id: "dave" },
  },
  {
    entity: { type: "group", id: "eng" },
    relation: "member",
    subject: { type: "group", id: "sub", relation: "member" },
  },
  {
    entity: { type: "group", id: "sub" },
    relation: "member",
    subject: { type: "user", id: "erin" },
  },
  // acme administrators: frank directly, plus the eng group's members (userset)
  {
    entity: { type: "org", id: "acme" },
    relation: "administrator",
    subject: { type: "user", id: "frank" },
  },
  {
    entity: { type: "org", id: "acme" },
    relation: "administrator",
    subject: { type: "group", id: "eng", relation: "member" },
  },
  // repo r1 under acme, owned by carol
  {
    entity: { type: "repo", id: "r1" },
    relation: "parent",
    subject: { type: "org", id: "acme" },
  },
  {
    entity: { type: "repo", id: "r1" },
    relation: "owner",
    subject: { type: "user", id: "carol" },
  },
]);
await storage.writeAttributes([
  { entity: { type: "org", id: "acme" }, values: { suspended: false } },
  { entity: { type: "org", id: "evil" }, values: { suspended: true } },
  {
    entity: { type: "doc", id: "d1" },
    values: { level: 3, regions: ["us", "eu"] },
  },
]);

// 3 ─ Check
const engine = createEngine({ schema, storage });
const user = (id: string) => ({ type: "user", id }) as const;
const print = async (label: string, result: Promise<boolean>) =>
  console.log(`  ${(await result) ? "✓ allow" : "✗ deny "}   ${label}`);

console.log("check():");
await print(
  "alice (member) → view acme",
  engine.check(user("alice"), "view", { type: "org", id: "acme" }),
);
await print(
  "alice          → view evil (suspended ⇒ deny-overrides)",
  engine.check(user("alice"), "view", { type: "org", id: "evil" }),
);
await print(
  "alice          → view initech (suspended never set ⇒ denied)",
  engine.check(user("alice"), "view", { type: "org", id: "initech" }),
);
await print(
  "dave           → admin acme (via group:eng#member userset)",
  engine.check(user("dave"), "admin", { type: "org", id: "acme" }),
);
await print(
  "erin           → admin acme (via nested sub#member → eng#member)",
  engine.check(user("erin"), "admin", { type: "org", id: "acme" }),
);
await print(
  "carol          → admin acme (not in any admin set)",
  engine.check(user("carol"), "admin", { type: "org", id: "acme" }),
);
await print(
  "bob (acme admin) → edit repo r1 (via r1.parent.admin)",
  engine.check(user("bob"), "edit", { type: "repo", id: "r1" }),
);
await print(
  "alice (acme member) → view repo r1 (via r1.parent.member)",
  engine.check(user("alice"), "view", { type: "repo", id: "r1" }),
);
await print(
  "dave           → view repo r1 (admin of acme, not member)",
  engine.check(user("dave"), "view", { type: "repo", id: "r1" }),
);
await print(
  "carol          → read d1 @ clearance 5 (level 3)",
  engine.check(
    user("carol"),
    "read",
    { type: "doc", id: "d1" },
    { clearance: 5 },
  ),
);
await print(
  "dave           → release repo r1 (r1.parent.can('approval'))",
  engine.check(user("dave"), "release", { type: "repo", id: "r1" }),
);
await print(
  "alice          → release repo r1 (member of acme, not admin/owner)",
  engine.check(user("alice"), "release", { type: "repo", id: "r1" }),
);
await print(
  "alice          → audit d1 @ cap 5 (level 3, via within_budget fn)",
  engine.check(user("alice"), "audit", { type: "doc", id: "d1" }, { cap: 5 }),
);
await print(
  "alice          → access d1 from 'us' (regions ['us','eu'], via .in)",
  engine.check(user("alice"), "access", { type: "doc", id: "d1" }, { region: "us" }),
);
await print(
  "alice          → access d1 from 'jp'",
  engine.check(user("alice"), "access", { type: "doc", id: "d1" }, { region: "jp" }),
);
