import { describe, expect, test } from "bun:test";
import { createEngine } from "../src/check";
import { t } from "../src/datatype";
import { entity } from "../src/entity";
import type { CompiledExpr } from "../src/expr/base";
import { or } from "../src/expr/boolean";
import { policies } from "../src/policies";
import { compileSchema, type Schema } from "../src/schema";
import type { AttributeRecord, EntityRef, Tuple } from "../src/storage";
import { tupleStorage } from "./helpers";

const alice: EntityRef = { type: "user", id: "alice" };
const node = (id: string): EntityRef => ({ type: "node", id });
const edge = (from: string, relation: string, to: string): Tuple => ({
  entity: node(from),
  relation,
  subject: node(to),
});
const owns = (id: string): Tuple => ({
  entity: node(id),
  relation: "owner",
  subject: alice,
});

const User = entity("user");
const Node: any = entity("node", {
  attributes: { flag: t.boolean(), level: t.number() },
  relations: { owner: User, next: () => Node, also: () => Node },
});

describe("results reached inside an open cycle", () => {
  // n1 and n2 point at each other and alice owns n1, so she can "see" both.
  // Checking n1 first evaluates n2 while n1 is open: n2 looks false there.
  const schema = compileSchema({
    entities: [User, Node],
    policies: policies()
      .allow(User, "see", Node, { if: (_, n: any) => n.next.can("see").or(n.owner) })
      .allow(User, "both", Node, {
        if: (_, n: any) => n.next.can("see").and(n.also.can("see")),
      })
      .allow(User, "hidden", Node, {
        if: (_, n: any) => n.next.can("see").and(n.also.can("see").not()),
      })
      .allow(User, "open", Node, { if: (_, n: any) => n.next.can("see") })
      .deny(User, "open", Node, { if: (_, n: any) => n.also.can("see") }),
  });
  const engine = createEngine({
    schema,
    storage: tupleStorage([
      edge("n1", "next", "n2"),
      edge("n2", "next", "n1"),
      owns("n1"),
      edge("top", "next", "n1"),
      edge("top", "also", "n2"),
    ]),
  });
  const check = (action: string, id: string) => engine.check(alice, action, node(id));

  test("each check on its own", async () => {
    expect(await check("see", "n1")).toBe(true);
    expect(await check("see", "n2")).toBe(true);
  });
  test("both in one check", async () => {
    expect(await check("both", "top")).toBe(true);
  });
  test("a stale false under not() doesn't grant", async () => {
    expect(await check("hidden", "top")).toBe(false);
  });
  test("a stale false in a deny doesn't grant", async () => {
    expect(await check("open", "top")).toBe(false);
  });
});

test("a long chain is evaluated once per node", async () => {
  // Every node reaches the next one twice, so without a cache this is 2^200.
  const schema = compileSchema({
    entities: [User, Node],
    policies: policies().allow(User, "see", Node, {
      if: (_, n: any) => n.next.can("see").or(n.also.can("see")),
    }),
  });
  const tuples: Tuple[] = [];
  for (let i = 0; i < 200; i++) {
    tuples.push(edge(`${i}`, "next", `${i + 1}`), edge(`${i}`, "also", `${i + 1}`));
  }
  const engine = createEngine({ schema, storage: tupleStorage(tuples) });
  expect(await engine.check(alice, "see", node("0"))).toBe(false);
});

test("entities that all link to each other are read once each", async () => {
  // Trying every path through 30 linked nodes would never finish.
  const schema = compileSchema({
    entities: [User, Node],
    policies: policies().allow(User, "see", Node, {
      if: (_, n: any) => n.owner.or(n.next.can("see")),
    }),
  });
  const ids = Array.from({ length: 30 }, (_, i) => `${i}`);
  const storage = tupleStorage(
    ids.flatMap((from) => ids.filter((to) => to !== from).map((to) => edge(from, "next", to))),
  );
  let reads = 0;
  const engine = createEngine({
    schema,
    storage: {
      ...storage,
      readTuples(filter) {
        reads++;
        return storage.readTuples(filter);
      },
    },
  });
  expect(await engine.check(alice, "see", node("0"))).toBe(false);
  expect(reads).toBe(60); // "owner" and "next" for each node
});

describe("a missing attribute inside a cycle", () => {
  // n1 and n2 point at each other; whether either is visible hangs on a flag
  // that was never set.
  const schema = compileSchema({
    entities: [User, Node],
    policies: policies()
      .allow(User, "see", Node, { if: (_, n: any) => n.next.can("see").or(n.flag) })
      .allow(User, "hidden", Node, { if: (_, n: any) => n.next.can("see").not() })
      .allow(User, "open", Node)
      .deny(User, "open", Node, { if: (_, n: any) => n.next.can("see") }),
  });
  const ring = [edge("n1", "next", "n2"), edge("n2", "next", "n1")];
  const check = (action: string, flags: Record<string, boolean>) =>
    createEngine({
      schema,
      storage: tupleStorage(
        ring,
        Object.entries(flags).map(([id, flag]) => ({ entity: node(id), values: { flag } })),
      ),
    }).check(alice, action, node("n1"));

  test("never grants", async () => {
    expect(await check("see", {})).toBe(false);
    expect(await check("hidden", {})).toBe(false);
    expect(await check("open", {})).toBe(false);
    expect(await check("hidden", { n1: false })).toBe(false);
    expect(await check("open", { n1: false })).toBe(false);
  });
  test("doesn't matter once another node decides", async () => {
    expect(await check("see", { n2: true })).toBe(true);
  });
  test("grants once every flag is known to be false", async () => {
    expect(await check("hidden", { n1: false, n2: false })).toBe(true);
    expect(await check("open", { n1: false, n2: false })).toBe(true);
  });
});

test("missing attributes don't make a dense cycle slow", async () => {
  const schema = compileSchema({
    entities: [User, Node],
    policies: policies()
      .allow(User, "see", Node, { if: (_, n: any) => n.flag.or(n.next.can("see")) })
      .allow(User, "hidden", Node, { if: (_, n: any) => n.can("see").not() }),
  });
  const ids = Array.from({ length: 30 }, (_, i) => `${i}`);
  const storage = tupleStorage(
    ids.flatMap((from) => ids.filter((to) => to !== from).map((to) => edge(from, "next", to))),
  );
  let reads = 0;
  const engine = createEngine({
    schema,
    storage: {
      ...storage,
      readTuples(filter) {
        reads++;
        return storage.readTuples(filter);
      },
    },
  });
  expect(await engine.check(alice, "see", node("0"))).toBe(false);
  expect(await engine.check(alice, "hidden", node("0"))).toBe(false);
  expect(reads).toBeLessThan(100);
});

// ── Random schemas ───────────────────────────────────────────────────────────

function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const ACTIONS = ["low", "high"];
const IDS = ["1", "2", "3", "4"];

/**
 * `layered`: "low" never uses negation, and "high" negates (or denies on) "low"
 * only. Such a schema has one right answer, which `fixpoint` computes.
 * Otherwise anything goes, including actions that depend on their own negation.
 */
function randomSchema(rnd: () => number, layered: boolean): Schema {
  const pick = <T>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)]!;

  const condition = (n: any, actions: string[], negatable: string[], depth: number): any => {
    const roll = rnd();
    if (depth === 0 || roll < 0.2) {
      if (actions.length === 0 || rnd() < 0.4) {
        return pick([n.owner, n.next.owner, n.flag, n.flag, n.level.gte(2)]);
      }
      return pick([n, n.next, n.also]).can(pick(actions));
    }
    if (roll < 0.4) {
      const inner = condition(n, negatable, layered ? [] : negatable, depth - 1);
      // Comparing a condition with a boolean can negate it too.
      return rnd() < 0.7 ? inner.not() : or(inner).eq(rnd() < 0.5);
    }
    const a = condition(n, actions, negatable, depth - 1);
    const b = condition(n, actions, negatable, depth - 1);
    return roll < 0.7 ? a.or(b) : a.and(b);
  };

  const set = policies();
  for (const action of ACTIONS) {
    const positive = layered && action === "low" ? ["low"] : ACTIONS;
    const negatable = layered ? (action === "low" ? [] : ["low"]) : ACTIONS;
    const rules = 1 + Math.floor(rnd() * 2);
    for (let i = 0; i < rules; i++) {
      set.allow(User, action, Node, {
        if: (_: any, n: any) => condition(n, positive, negatable, 2),
      });
    }
    if (rnd() < 0.4) {
      set.deny(User, action, Node, {
        // In a layered schema a deny is itself a negation, so nothing in it may
        // be negated again except relations.
        if: (_: any, n: any) => condition(n, negatable, layered ? [] : negatable, 1),
      });
    }
  }
  return compileSchema({ entities: [User, Node], policies: set });
}

function randomTuples(rnd: () => number): Tuple[] {
  const tuples: Tuple[] = [];
  for (const from of IDS) {
    if (rnd() < 0.3) tuples.push(owns(from));
    for (const to of IDS) {
      if (rnd() < 0.35) tuples.push(edge(from, "next", to));
      if (rnd() < 0.2) tuples.push(edge(from, "also", to));
    }
  }
  return tuples;
}

function randomAttributes(rnd: () => number): AttributeRecord[] {
  return IDS.map((id) => {
    const values: AttributeRecord["values"] = {};
    if (rnd() < 0.6) values.flag = rnd() < 0.4;
    if (rnd() < 0.6) values.level = Math.floor(rnd() * 4);
    return { entity: node(id), values };
  });
}

// Truth as a number: 0 is false, 1 is true, and 0.5 is unknown. Then "and" is
// the minimum, "or" the maximum, and "not" is 1 - x.
type Truth = number;
const UNKNOWN: Truth = 0.5;

interface Data {
  schema: Schema;
  tuples: Tuple[];
  attributes: AttributeRecord[];
}

/** Evaluate one check, asking `can` for every `.can` it needs. */
function evaluate(
  { schema, tuples, attributes }: Data,
  action: string,
  id: string,
  can: (action: string, id: string) => Truth,
): Truth {
  const follow = (ids: string[], relation: string) =>
    ids.flatMap((from) =>
      tuples
        .filter((tp) => tp.entity.id === from && tp.relation === relation)
        .map((tp) => tp.subject.id),
    );
  const attribute = (name: string) =>
    attributes.find((a) => a.entity.id === id)?.values[name];
  const expr = (e: CompiledExpr): Truth => {
    switch (e.type) {
      case "literal":
        return e.value ? 1 : 0;
      case "and":
        return Math.min(...e.conditions.map(expr));
      case "or":
        return Math.max(...e.conditions.map(expr));
      case "not":
        return 1 - expr(e.condition);
      case "eq": {
        const [l, r] = [expr(e.left), expr(e.right)];
        return l === UNKNOWN || r === UNKNOWN ? UNKNOWN : l === r ? 1 : 0;
      }
      case "gte": {
        const level = attribute("level");
        return level === undefined ? UNKNOWN : (level as number) >= 2 ? 1 : 0;
      }
      case "field": {
        if (e.path[0] === "flag") {
          const flag = attribute("flag");
          return flag === undefined ? UNKNOWN : flag ? 1 : 0;
        }
        return e.path.reduce(follow, [id]).includes(alice.id) ? 1 : 0;
      }
      case "check":
        return Math.max(0, ...e.path.reduce(follow, [id]).map((to) => can(e.action, to)));
      default:
        throw new Error(`unexpected '${e.type}'`);
    }
  };
  const strongest = (mode: string) =>
    Math.max(
      0,
      ...schema.rules
        .filter((r) => r.mode === mode && r.actions.includes(action))
        .map((r) => expr(r.condition)),
    );
  return Math.min(strongest("allow"), 1 - strongest("deny"));
}

/** The documented meaning, with no cache: a check already in progress is false. */
function uncached(data: Data, action: string, id: string): Truth {
  const run = (a: string, i: string, open: string[]): Truth => {
    const key = `${a} ${i}`;
    if (open.includes(key)) return 0;
    return evaluate(data, a, i, (a2, i2) => run(a2, i2, [...open, key]));
  };
  return run(action, id, []);
}

/** The right answers for a layered schema: start from false, raise until stable. */
function fixpoint(data: Data): Map<string, Truth> {
  const found = new Map<string, Truth>();
  const get = (action: string, id: string) => found.get(`${action} ${id}`) ?? 0;
  for (const action of ACTIONS) {
    for (let changed = true; changed; ) {
      changed = false;
      for (const id of IDS) {
        const value = evaluate(data, action, id, get);
        if (value > get(action, id)) {
          found.set(`${action} ${id}`, value);
          changed = true;
        }
      }
    }
  }
  return found;
}

describe("random schemas agree with an evaluator that has no cache", () => {
  for (const layered of [true, false]) {
    test(layered ? "negation outside cycles" : "negation anywhere", async () => {
      const seen = new Map<Truth, number>();
      for (let seed = 1; seed <= 500; seed++) {
        const rnd = random(seed);
        const schema = randomSchema(rnd, layered);
        const tuples = randomTuples(rnd);
        const attributes = randomAttributes(rnd);
        const data = { schema, tuples, attributes };
        const engine = createEngine({ schema, storage: tupleStorage(tuples, attributes) });
        const right = layered ? fixpoint(data) : undefined;
        for (const action of ACTIONS) {
          for (const id of IDS) {
            const label = `seed ${seed}: ${action} ${id} `;
            const expected = uncached(data, action, id);
            const actual = await engine.check(alice, action, node(id));
            expect(label + actual).toBe(label + (expected === 1));
            if (right) expect(label + expected).toBe(label + (right.get(`${action} ${id}`) ?? 0));
            seen.set(expected, (seen.get(expected) ?? 0) + 1);
          }
        }
      }
      // Guard against a generator that only produces trivial schemas.
      expect([...seen.keys()].sort()).toEqual([0, UNKNOWN, 1]);
      expect(Math.min(...seen.values())).toBeGreaterThan(250);
    }, 60_000);
  }
});
