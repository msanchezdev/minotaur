import { describe, expect, test } from "bun:test";
import { createEngine } from "../src/check";
import { t } from "../src/datatype";
import { entity } from "../src/entity";
import { or } from "../src/expr/boolean";
import { policies } from "../src/policies";
import { compileSchema } from "../src/schema";
import type { Tuple } from "../src/storage";
import { tupleStorage } from "./helpers";

const User = entity("user", { attributes: { rank: t.number() } });
const Org = entity("org", {
  attributes: { active: t.boolean() },
  relations: { member: User },
});
const Doc = entity("doc", {
  attributes: {
    missing: t.boolean(),
    yes: t.boolean(),
    no: t.boolean(),
    level: t.number(),
    regions: t.array(t.string()),
    region: t.string(),
    known: t.array(t.string()),
  },
  relations: { org: Org, owner: User, reviewer: User },
});

const alice = { type: "user", id: "alice" };
const d1 = { type: "doc", id: "d1" };
const o1 = { type: "org", id: "o1" };
const tuples: Tuple[] = [
  { entity: d1, relation: "org", subject: o1 },
  { entity: d1, relation: "owner", subject: alice },
];
const attributes = [{ entity: d1, values: { yes: true, no: false, known: ["eu"] } }];

type Result = "true" | "false" | "unknown";

// `check()` only says granted or not, so ask three questions: does the
// condition grant, does its negation grant, and does it stop as a deny?
async function resultOf(condition: (doc: any, user: any) => any): Promise<Result> {
  const schema = compileSchema({
    entities: [User, Org, Doc],
    policies: policies()
      .allow(User, "active", Org, { if: (_, o) => o.active })
      .allow(User, "active", User)
      .allow(User, "suspended", Org)
      .deny(User, "suspended", Org, { if: (_, o) => o.active })
      .allow(User, "is", Doc, { if: (u, d) => condition(d, u) })
      .allow(User, "isNot", Doc, { if: (u, d) => or(condition(d, u)).not() })
      .allow(User, "undenied", Doc)
      .deny(User, "undenied", Doc, { if: (u, d) => condition(d, u) }),
  });
  const engine = createEngine({ schema, storage: tupleStorage(tuples, attributes) });
  const is = await engine.check(alice, "is", d1);
  const isNot = await engine.check(alice, "isNot", d1);
  // A deny stops on true and unknown, which is exactly when "not" can't grant.
  expect(await engine.check(alice, "undenied", d1)).toBe(isNot);
  expect(is && isNot).toBe(false);
  return is ? "true" : isNot ? "false" : "unknown";
}

const cases: [string, Result, (doc: any, user: any) => any][] = [
  ["missing", "unknown", (d) => d.missing],
  ["not missing", "unknown", (d) => d.missing.not()],
  ["not not missing", "unknown", (d) => d.missing.not().not()],
  // and
  ["true and missing", "unknown", (d) => d.yes.and(d.missing)],
  ["missing and true", "unknown", (d) => d.missing.and(d.yes)],
  ["false and missing", "false", (d) => d.no.and(d.missing)],
  ["missing and false", "false", (d) => d.missing.and(d.no)],
  // or
  ["true or missing", "true", (d) => d.yes.or(d.missing)],
  ["missing or true", "true", (d) => d.missing.or(d.yes)],
  ["false or missing", "unknown", (d) => d.no.or(d.missing)],
  ["missing or not missing", "unknown", (d) => d.missing.or(d.missing.not())],
  // comparisons
  ["missing = true", "unknown", (d) => d.missing.eq(true)],
  ["missing = false", "unknown", (d) => d.missing.eq(false)],
  ["missing != true", "unknown", (d) => d.missing.neq(true)],
  ["missing number >= 1", "unknown", (d) => d.level.gte(1)],
  ["missing number < 1", "unknown", (d) => d.level.lt(1)],
  ["missing actor attribute", "unknown", (_, u) => u.rank.gte(1)],
  ["(false or missing) = false", "unknown", (d) => d.no.or(d.missing).eq(false)],
  ["(true or missing) = false", "false", (d) => d.yes.or(d.missing).eq(false)],
  ["(false and missing) = false", "true", (d) => d.no.and(d.missing).eq(false)],
  // in
  ["missing value in a list", "unknown", (d) => d.region.in(d.known)],
  ["value in a missing list", "unknown", (d) => d.region.in(d.regions)],
  // .can: the org never said whether it's active
  ["can, through allow", "unknown", (d) => d.org.can("active")],
  ["can, through deny", "unknown", (d) => d.org.can("suspended")],
  ["can = false", "unknown", (d) => d.org.can("active").eq(false)],
  ["can or true", "true", (d) => d.org.can("active").or(d.owner)],
  // A relation that isn't stored is known not to hold.
  ["relation held", "true", (d) => d.owner],
  ["relation not held", "false", (d) => d.reviewer],
  ["relation path not held", "false", (d) => d.org.member],
  ["can on nobody", "false", (d) => d.reviewer.can("active")],
];

describe("a missing attribute is unknown", () => {
  test.each(cases)("%s is %s", async (_, expected, condition) => {
    expect(await resultOf(condition)).toBe(expected);
  });
});
