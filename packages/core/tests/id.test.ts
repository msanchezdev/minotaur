import { describe, expect, test } from "bun:test";
import { createEngine, type EngineStorage } from "../src/check";
import { entity } from "../src/entity";
import { InvalidIdError } from "../src/error";
import { assertValidId, encodeKey } from "../src/id";
import { policies } from "../src/policies";
import { compileSchema } from "../src/schema";
import type { Tuple } from "../src/storage";
import { tupleStorage } from "./helpers";

describe("encodeKey", () => {
  test("different parts never give the same key", () => {
    const parts = ["", "a", "b", "\0", " ", ":", "#", "|", ",", '"', '","', "\\", '\\"', "[", "\ud800", "\ufffd"];
    const keys = new Set<string>();
    let count = 0;
    for (const a of parts) {
      keys.add(encodeKey(a));
      count++;
      for (const b of parts) {
        keys.add(encodeKey(a, b));
        count++;
        for (const c of parts) {
          keys.add(encodeKey(a, b, c));
          count++;
        }
      }
    }
    expect(keys.size).toBe(count);
  });
});

const invalid: [string, unknown][] = [
  ["empty", ""],
  ["blank", "  "],
  ["NUL", "a\0b"],
  ["newline", "a\nb"],
  ["DEL", "a\x7f"],
  ["unpaired surrogate", "a\ud800"],
  ["undefined", undefined],
  ["number", 1],
];

describe("assertValidId", () => {
  test.each(invalid)("refuses %s", (_, id) => {
    expect(() => assertValidId(id)).toThrow(InvalidIdError);
  });

  test.each(["1", "a b", "a:b#c|d", "é", "日本", "😀", "a@example.com", "x/y"])(
    "accepts %s",
    (id) => {
      expect(() => assertValidId(id)).not.toThrow();
    },
  );
});

describe("check() and ids", () => {
  const User = entity("user");
  const Doc = entity("doc", { relations: { owner: User } });
  const schema = compileSchema({
    entities: [User, Doc],
    policies: policies()
      .allow(User, "view", Doc, { if: (_, d) => d.owner })
      .allow(User, "create", Doc),
  });
  const engine = createEngine({ schema, storage: tupleStorage([]) });

  test.each(invalid)("refuses %s as actor or resource", async (_, id) => {
    const bad = id as string;
    await expect(
      engine.check({ type: "user", id: bad }, "create", { type: "doc", id: "1" }),
    ).rejects.toThrow(InvalidIdError);
    await expect(
      engine.check({ type: "user", id: "1" }, "create", { type: "doc", id: bad }),
    ).rejects.toThrow(InvalidIdError);
  });
});

// "team" with id "sub:1" and "team:sub" with id "1" are different entities that
// look the same once joined with ":".
describe("engine keys don't collide", () => {
  const User = entity("user");
  const Team = entity("team", { relations: { member: User } });
  const Sub = entity("team:sub", { relations: { member: User } });
  const Doc = entity("doc", {
    relations: {
      first: Team,
      second: Sub,
      reader: [Team.member, Sub.member],
    },
  });
  const schema = compileSchema({
    entities: [User, Team, Sub, Doc],
    policies: policies()
      .allow(User, "enter", Team, { if: (_, t) => t.member })
      .allow(User, "enter", Sub, { if: (_, t) => t.member })
      .allow(User, "both", Doc, {
        if: (_, d) => d.first.can("enter").and(d.second.can("enter")),
      })
      .allow(User, "read", Doc, { if: (_, d) => d.reader }),
  });
  const alice = { type: "user", id: "alice" };
  const team = { type: "team", id: "sub:1" };
  const sub = { type: "team:sub", id: "1" };
  const doc = { type: "doc", id: "d" };
  const check = (tuples: Tuple[], action: string) => {
    const storage: EngineStorage = tupleStorage(tuples);
    return createEngine({ schema, storage }).check(alice, action, doc);
  };

  test("a cached result isn't used for another entity", async () => {
    const tuples = [
      { entity: doc, relation: "first", subject: team },
      { entity: doc, relation: "second", subject: sub },
      { entity: team, relation: "member", subject: alice },
    ];
    expect(await check(tuples, "both")).toBe(false);
  });

  test("a visited group doesn't hide another one", async () => {
    const tuples = [
      { entity: doc, relation: "reader", subject: { ...team, relation: "member" } },
      { entity: doc, relation: "reader", subject: { ...sub, relation: "member" } },
      { entity: sub, relation: "member", subject: alice },
    ];
    expect(await check(tuples, "read")).toBe(true);
  });
});
