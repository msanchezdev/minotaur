import { describe, expect, test } from "bun:test";
import { createEngine } from "../src/check";
import { t } from "../src/datatype";
import { entity } from "../src/entity";
import { MissingRequestValueError } from "../src/error";
import { policies } from "../src/policies";
import { compileSchema } from "../src/schema";
import type { AttributeValue } from "../src/storage";
import { tupleStorage } from "./helpers";

const User = entity("user");
const Doc = entity("doc", { relations: { owner: User } });
const alice = { type: "user", id: "alice" };
const d1 = { type: "doc", id: "d1" };

describe("declared request values", () => {
  const schema = compileSchema({
    entities: [User, Doc],
    policies: policies()
      .allow(User, "pay", Doc, {
        data: { amount: t.number(), currency: t.string() },
        if: (_, d, { data }) => d.owner.or(data.amount.lte(5).and(data.currency.eq("eur"))),
      })
      .allow(User, "stop", Doc)
      .deny(User, "stop", Doc, {
        data: { toString: t.boolean() },
        if: (_, _d, { data }) => (data as any).toString,
      })
      .allow(User, "settle", Doc, { if: (_, d) => d.can("pay") })
      .allow(User, "view", Doc),
  });
  const engine = createEngine({ schema, storage: tupleStorage([{ entity: d1, relation: "owner", subject: alice }]) });
  const check = (action: string, context?: Record<string, AttributeValue>) =>
    engine.check(alice, action, d1, context);
  const missing = async (promise: Promise<boolean>) => {
    const error = await promise.then(
      (result) => new Error(`expected an error, got ${result}`),
      (e) => e,
    );
    expect(error.name).toBe("MissingRequestValueError");
    expect(error).toBeInstanceOf(MissingRequestValueError);
    return error.message as string;
  };

  test("leaving one out is an error that names it", async () => {
    expect(await missing(check("pay", { amount: 1 }))).toContain("'currency'");
  });
  test("even when the answer wouldn't have needed it", async () => {
    const message = await missing(check("pay")); // alice is the owner
    expect(message).toContain("'amount'");
    expect(message).toContain("'currency'");
  });
  test("in a deny, and for a name every object inherits", async () => {
    expect(await missing(check("stop"))).toContain("'toString'");
  });
  test("in a rule reached through .can", async () => {
    expect(await missing(check("settle"))).toContain("'pay'");
  });
  test("null and undefined count as left out", async () => {
    await missing(check("pay", { amount: 1, currency: undefined as any }));
    await missing(check("pay", { amount: 1, currency: null as any }));
  });
  test("other actions don't need it", async () => {
    expect(await check("view")).toBe(true);
    expect(await check("pay", { amount: 9, currency: "usd" })).toBe(true);
  });
});
