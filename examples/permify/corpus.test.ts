// Smoke test: the real Permify scenario files compile and evaluate end to end
// against the in-memory adapter. Proves the corpus runs on the actual engine.
import { describe, expect, test } from "bun:test";
import {
  compileSchema,
  createEngine,
  type AttributeRecord,
  type EntityRef,
  type Schema,
  type Tuple,
} from "@mntr/core";
import { MemoryStorage } from "@mntr/storage-memory";

import banking, { Account as BankAccount, User as BankUser } from "./05-banking-system";
import mercury, {
  Account as MercuryAccount,
  Organization as MercuryOrg,
  User as MercuryUser,
} from "./09-mercury";
import disney, {
  Account as DisneyAccount,
  Content as DisneyContent,
  Profile as DisneyProfile,
  User as DisneyUser,
  Watchlist as DisneyWatchlist,
} from "./11-disney-plus";

async function engineFor(
  schema: Schema,
  tuples: Tuple[],
  attributes: AttributeRecord[] = [],
) {
  const storage = new MemoryStorage();
  await storage.setSchema(schema);
  if (tuples.length) await storage.writeTuples(tuples);
  if (attributes.length) await storage.writeAttributes(attributes);
  return createEngine({ schema, storage });
}

const ref = (type: string, id: string): EntityRef => ({ type, id });

describe("permify corpus — 05 banking", () => {
  const schema = compileSchema({
    entities: [BankUser, BankAccount],
    policies: banking,
  });
  const engine = engineFor(
    schema,
    [{ entity: ref("account", "a1"), relation: "owner", subject: ref("user", "alice") }],
    [{ entity: ref("account", "a1"), values: { balance: 1000 } }],
  );
  const acct = ref("account", "a1");

  test("owner withdraws within balance and limit", async () => {
    expect(await (await engine).check(ref("user", "alice"), "withdraw", acct, { amount: 500 })).toBe(true);
  });
  test("withdraw over the 5000 cap is denied", async () => {
    expect(await (await engine).check(ref("user", "alice"), "withdraw", acct, { amount: 6000 })).toBe(false);
  });
  test("withdraw over balance is denied", async () => {
    expect(await (await engine).check(ref("user", "alice"), "withdraw", acct, { amount: 2000 })).toBe(false);
  });
  test("non-owner cannot withdraw", async () => {
    expect(await (await engine).check(ref("user", "bob"), "withdraw", acct, { amount: 500 })).toBe(false);
  });
});

describe("permify corpus — 09 mercury", () => {
  const schema = compileSchema({
    entities: [MercuryUser, MercuryOrg, MercuryAccount],
    policies: mercury,
  });
  const engine = engineFor(
    schema,
    [
      { entity: ref("organization", "acme"), relation: "admin", subject: ref("user", "bob") },
      { entity: ref("organization", "acme"), relation: "member", subject: ref("user", "alice") },
      { entity: ref("account", "a1"), relation: "owner", subject: ref("organization", "acme") },
    ],
    [
      {
        entity: ref("organization", "acme"),
        values: { approval_num: 10, member_approval_limit: 3, admin_approval_limit: 8 },
      },
      { entity: ref("account", "a1"), values: { balance: 1000, withdraw_limit: 500 } },
    ],
  );
  const acme = ref("organization", "acme");
  const acct = ref("account", "a1");

  test("admin can approve", async () => {
    expect(await (await engine).check(ref("user", "bob"), "approve", acme)).toBe(true);
  });
  test("member cannot approve", async () => {
    expect(await (await engine).check(ref("user", "alice"), "approve", acme)).toBe(false);
  });
  test("withdraw within limit", async () => {
    expect(await (await engine).check(ref("user", "alice"), "withdraw", acct, { amount: 300 })).toBe(true);
  });
  test("over limit but owner.approval (member within approval) succeeds", async () => {
    expect(await (await engine).check(ref("user", "alice"), "withdraw", acct, { amount: 700 })).toBe(true);
  });
  test("over limit, no approval authority, denied", async () => {
    expect(await (await engine).check(ref("user", "carol"), "withdraw", acct, { amount: 700 })).toBe(false);
  });
  test("over balance is denied", async () => {
    expect(await (await engine).check(ref("user", "alice"), "withdraw", acct, { amount: 2000 })).toBe(false);
  });
});

describe("permify corpus — 11 disney", () => {
  const schema = compileSchema({
    entities: [DisneyUser, DisneyAccount, DisneyProfile, DisneyWatchlist, DisneyContent],
    policies: disney,
  });
  const engine = engineFor(
    schema,
    [
      { entity: ref("account", "acc1"), relation: "owner", subject: ref("user", "alice") },
      { entity: ref("profile", "p1"), relation: "owner", subject: ref("account", "acc1") },
      { entity: ref("watchlist", "w1"), relation: "owner", subject: ref("profile", "p1") },
      { entity: ref("content", "c1"), relation: "user", subject: ref("profile", "p1") },
    ],
    [{ entity: ref("content", "c1"), values: { age_rating: 13, allowed_region: ["us", "eu"] } }],
  );
  const c1 = ref("content", "c1");

  test("user creates a profile on their own account", async () => {
    expect(await (await engine).check(ref("user", "alice"), "create_profile", ref("account", "acc1"))).toBe(true);
  });
  test("owning account edits its profile (actor is an account)", async () => {
    expect(await (await engine).check(ref("account", "acc1"), "edit", ref("profile", "p1"))).toBe(true);
  });
  test("owning profile edits its watchlist (actor is a profile)", async () => {
    expect(await (await engine).check(ref("profile", "p1"), "edit", ref("watchlist", "w1"))).toBe(true);
  });
  test("view allowed when age & region pass", async () => {
    expect(await (await engine).check(ref("user", "viewer"), "view", c1, { age: 15, region: "us" })).toBe(true);
  });
  test("view denied when underage", async () => {
    expect(await (await engine).check(ref("user", "viewer"), "view", c1, { age: 10, region: "us" })).toBe(false);
  });
  test("view denied when region not allowed", async () => {
    expect(await (await engine).check(ref("user", "viewer"), "view", c1, { age: 15, region: "jp" })).toBe(false);
  });
  test("profile adds content to its watchlist", async () => {
    expect(await (await engine).check(ref("profile", "p1"), "add_watchlist", c1)).toBe(true);
  });
});
