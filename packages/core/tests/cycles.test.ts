import { describe, expect, test } from "bun:test";
import { createEngine } from "../src/check";
import { entity } from "../src/entity";
import type { CompiledExpr } from "../src/expr/base";
import { policies } from "../src/policies";
import { compileSchema, type Schema } from "../src/schema";
import type { EntityRef, Tuple } from "../src/storage";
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
      if (actions.length === 0 || rnd() < 0.3) return pick([n.owner, n.next.owner]);
      return pick([n, n.next, n.also]).can(pick(actions));
    }
    if (roll < 0.4) return condition(n, negatable, layered ? [] : negatable, depth - 1).not();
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

type Can = (action: string, id: string) => boolean;

/** Evaluate one check, asking `can` for every `.can` it needs. */
function evaluate(schema: Schema, tuples: Tuple[], action: string, id: string, can: Can): boolean {
  const follow = (ids: string[], relation: string) =>
    ids.flatMap((from) =>
      tuples
        .filter((tp) => tp.entity.id === from && tp.relation === relation)
        .map((tp) => tp.subject.id),
    );
  const expr = (e: CompiledExpr): boolean => {
    switch (e.type) {
      case "and":
        return e.conditions.every(expr);
      case "or":
        return e.conditions.some(expr);
      case "not":
        return !expr(e.condition);
      case "field":
        return e.path.reduce(follow, [id]).includes(alice.id);
      case "check":
        return e.path.reduce(follow, [id]).some((target) => can(e.action, target));
      default:
        throw new Error(`unexpected '${e.type}'`);
    }
  };
  const passes = (mode: string) =>
    schema.rules.some(
      (r) => r.mode === mode && r.actions.includes(action) && expr(r.condition),
    );
  return !passes("deny") && passes("allow");
}

/** The documented meaning, with no cache: a check already in progress is false. */
function uncached(schema: Schema, tuples: Tuple[], action: string, id: string): boolean {
  const run = (a: string, i: string, open: string[]): boolean => {
    const key = `${a} ${i}`;
    if (open.includes(key)) return false;
    return evaluate(schema, tuples, a, i, (a2, i2) => run(a2, i2, [...open, key]));
  };
  return run(action, id, []);
}

/** The right answers for a layered schema: start from false, repeat until stable. */
function fixpoint(schema: Schema, tuples: Tuple[]): Set<string> {
  const granted = new Set<string>();
  for (const action of ACTIONS) {
    for (let changed = true; changed; ) {
      changed = false;
      for (const id of IDS) {
        const key = `${action} ${id}`;
        if (granted.has(key)) continue;
        if (evaluate(schema, tuples, action, id, (a, i) => granted.has(`${a} ${i}`))) {
          granted.add(key);
          changed = true;
        }
      }
    }
  }
  return granted;
}

describe("random schemas agree with an evaluator that has no cache", () => {
  for (const layered of [true, false]) {
    test(layered ? "negation outside cycles" : "negation anywhere", async () => {
      const seen = { true: 0, false: 0 };
      for (let seed = 1; seed <= 1500; seed++) {
        const rnd = random(seed);
        const schema = randomSchema(rnd, layered);
        const tuples = randomTuples(rnd);
        const engine = createEngine({ schema, storage: tupleStorage(tuples) });
        const right = layered ? fixpoint(schema, tuples) : undefined;
        for (const action of ACTIONS) {
          for (const id of IDS) {
            const label = `seed ${seed}: ${action} ${id} `;
            const expected = uncached(schema, tuples, action, id);
            const actual = await engine.check(alice, action, node(id));
            expect(label + actual).toBe(label + expected);
            if (right) expect(label + expected).toBe(label + right.has(`${action} ${id}`));
            seen[`${expected}`]++;
          }
        }
      }
      // Guard against a generator that only produces trivial schemas.
      expect(Math.min(seen.true, seen.false)).toBeGreaterThan(1000);
    }, 60_000);
  }
});
