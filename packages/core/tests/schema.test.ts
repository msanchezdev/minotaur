import { describe, expect, test } from "bun:test";
import { t } from "../src/datatype";
import { entity } from "../src/entity";
import { SchemaError } from "../src/error";
import { policies } from "../src/policies";
import { compileSchema } from "../src/schema";

const buildFixture = () => {
  const User = entity("user", {
    attributes: {
      email: t.string(),
    },
  });
  const Bot = entity("bot", {
    attributes: {
      api_key: t.string(),
    },
  });
  const Org = entity("org", {
    attributes: {
      name: t.string(),
    },
    relations: {
      admin: User,
    },
  });
  const Doc = entity("doc", {
    attributes: {
      title: t.string(),
    },
    relations: {
      org: Org,
      owner: [User, Bot],
    },
  });
  const Folder = entity("folder", {
    attributes: {
      name: t.string(),
    },
    relations: {
      parent: (): any => Folder,
    },
  });
  return { User, Bot, Org, Doc, Folder };
};

describe("compileSchema()", () => {
  test("emits a schema keyed by entity name", () => {
    const { User, Bot, Org, Doc } = buildFixture();
    const set = policies().allow(User, "view", Doc, {
      if: (a) => a.email.eq("x@y"),
    });
    const schema = compileSchema({
      entities: [User, Bot, Org, Doc],
      policies: set,
    });
    expect(schema.version).toBe(1);
    expect(Object.keys(schema.entities).sort()).toEqual([
      "bot",
      "doc",
      "org",
      "user",
    ]);
    expect(schema.entities.user!.attributes).toEqual({
      email: { type: "string" },
    });
  });

  test("relation normalization (single, array, lazy)", () => {
    const { User, Bot, Org, Doc, Folder } = buildFixture();
    const schema = compileSchema({
      entities: [User, Bot, Org, Doc, Folder],
      policies: policies(),
    });
    expect(schema.entities.org!.relations.admin).toEqual({
      name: "admin",
      targets: ["user"],
      usersets: [],
      lazy: false,
    });
    expect(schema.entities.doc!.relations.owner).toEqual({
      name: "owner",
      targets: ["user", "bot"],
      usersets: [],
      lazy: false,
    });
    expect(schema.entities.folder!.relations.parent).toEqual({
      name: "parent",
      targets: ["folder"],
      usersets: [],
      lazy: true,
    });
  });

  test("captures single-hop userset targets (@entity#relation)", () => {
    const User = entity("user");
    const Group = entity("group", { relations: { member: User } });
    const Doc = entity("doc", {
      relations: { viewer: [User, Group.member] },
    });
    const schema = compileSchema({
      entities: [User, Group, Doc],
      policies: policies(),
    });
    expect(schema.entities.doc!.relations.viewer).toEqual({
      name: "viewer",
      targets: ["user"],
      usersets: [{ entity: "group", relation: "member" }],
      lazy: false,
    });
  });

  test("captures rule data as contextFields", () => {
    const { User, Bot, Org, Doc } = buildFixture();
    const set = policies().allow(User, "view", Doc, {
      data: { tenant_id: t.string(), retries: t.number() },
      if: (_a, _r, ctx) => (ctx.data.tenant_id as any).eq("x"),
    });
    const schema = compileSchema({
      entities: [User, Bot, Org, Doc],
      policies: set,
    });
    expect(schema.rules).toHaveLength(1);
    expect(schema.rules[0]!.contextFields).toEqual({
      tenant_id: { type: "string" },
      retries: { type: "number" },
    });
  });

  test("rule fields are populated correctly", () => {
    const { User, Bot, Org, Doc } = buildFixture();
    const set = policies().allow(User, ["view", "edit"], Doc);
    const schema = compileSchema({
      entities: [User, Bot, Org, Doc],
      policies: set,
    });
    expect(schema.rules[0]).toMatchObject({
      mode: "allow",
      actor: "user",
      resource: "doc",
      actions: ["view", "edit"],
      contextFields: {},
    });
    expect(typeof (schema.rules[0]!.condition as any).type).toBe("string");
  });
});

describe("compileSchema() validation", () => {
  test("throws on duplicate entity name", () => {
    const A = entity("dup");
    const B = entity("dup");
    expect(() =>
      compileSchema({ entities: [A, B], policies: policies() }),
    ).toThrow(SchemaError);
    expect(() =>
      compileSchema({ entities: [A, B], policies: policies() }),
    ).toThrow(/duplicate entity name/);
  });

  test("throws when a relation target is not in the schema", () => {
    const User = entity("user");
    const Doc = entity("doc", { relations: { owner: User } });
    // Note: User is intentionally omitted from input.entities.
    expect(() =>
      compileSchema({ entities: [Doc], policies: policies() }),
    ).toThrow(/relation 'owner' points to 'user'/);
  });

  test("throws on a rule with an empty action array", () => {
    const User = entity("user");
    const Doc = entity("doc");
    const set = policies().allow(User, [], Doc);
    expect(() =>
      compileSchema({ entities: [User, Doc], policies: set }),
    ).toThrow(/empty action list/);
  });

  test("throws when a .can() references an undefined action", () => {
    const User = entity("user");
    const Org = entity("org", { relations: { admin: User } });
    const Doc = entity("doc", { relations: { org: Org } });
    const set = policies().allow(User, "view", Doc, {
      if: (_, d) => (d as any).org.can("nonexistent"),
    });
    expect(() =>
      compileSchema({ entities: [User, Org, Doc], policies: set }),
    ).toThrow(/no rule defines action 'nonexistent' on 'org'/);
  });

  test("throws when a rule's actor or resource is not in the schema", () => {
    const User = entity("user");
    const Doc = entity("doc");
    const Other = entity("other");
    const set = policies().allow(User, "view", Other);
    expect(() =>
      compileSchema({ entities: [User, Doc], policies: set }),
    ).toThrow(/resource 'other'/);

    const set2 = policies().allow(Other, "view", Doc);
    expect(() =>
      compileSchema({ entities: [User, Doc], policies: set2 }),
    ).toThrow(/actor 'other'/);
  });
});

describe("compileSchema() serialization", () => {
  test("round-trips through JSON without loss", () => {
    const { User, Bot, Org, Doc } = buildFixture();
    const set = policies().allow(User, "view", Doc, {
      data: { tenant: t.string() },
      if: (a) => a.email.eq("x@y"),
    });
    const schema = compileSchema({
      entities: [User, Bot, Org, Doc],
      policies: set,
    });
    const round = JSON.parse(JSON.stringify(schema));
    expect(round).toEqual(schema);
  });

  test("compiled conditions carry a known type discriminator", () => {
    const { User, Bot, Org, Doc } = buildFixture();
    const set = policies()
      .allow(User, "view", Doc, { if: (a) => a.email.eq("x") })
      .allow(User, "edit", Doc);
    const schema = compileSchema({
      entities: [User, Bot, Org, Doc],
      policies: set,
    });
    const known = new Set([
      "literal",
      "field",
      "eq",
      "neq",
      "gt",
      "gte",
      "lt",
      "lte",
      "and",
      "or",
      "not",
    ]);
    for (const r of schema.rules) {
      expect(known.has((r.condition as any).type)).toBe(true);
    }
  });
});
