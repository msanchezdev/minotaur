import { describe, expect, test } from "bun:test";
import { t } from "../src/datatype";
import { entity } from "../src/entity";
import { policies } from "../src/policies";
import { symMeta } from "../src/symbols";

const User = entity("user", {
  attributes: {
    email: t.string(),
    trust_level: t.number(),
  },
});

const Document = entity("document", {
  attributes: {
    title: t.string(),
  },
});

describe("policies()", () => {
  test("collects a single rule with compiled condition", () => {
    const set = policies().allow(User, "view", Document, {
      if: (actor) => actor.email.eq("x@y"),
    });

    const { rules } = set[symMeta];
    expect(rules).toHaveLength(1);
    const rule = rules[0]!;
    expect(rule.mode).toBe("allow");
    expect(rule.actor).toBe("user");
    expect(rule.resource).toBe("document");
    expect(rule.action).toEqual(["view"]);
    expect(rule.condition).toEqual({
      type: "eq",
      left: { type: "field", on: "actor", path: ["email"] },
      right: { type: "literal", value: "x@y" },
    });
  });

  test("normalizes a single action string into an array", () => {
    const set = policies().allow(User, "view", Document);
    expect(set[symMeta].rules[0]!.action).toEqual(["view"]);
  });

  test("accepts multiple actions", () => {
    const set = policies().allow(User, ["view", "edit"], Document);
    expect(set[symMeta].rules[0]!.action).toEqual(["view", "edit"]);
  });

  test("chains and collects rules in order", () => {
    const set = policies()
      .allow(User, "view", Document, {
        if: (actor) => actor.email.eq("a@b"),
      })
      .allow(User, "edit", Document, {
        if: (actor) => actor.email.eq("c@d"),
      });

    const { rules } = set[symMeta];
    expect(rules).toHaveLength(2);
    expect(rules[0]!.action).toEqual(["view"]);
    expect(rules[1]!.action).toEqual(["edit"]);
  });

  test("data proxy exposes context field exprs", () => {
    const set = policies().allow(User, "view", Document, {
      data: { tenant_id: t.string() },
      if: (_actor, _resource, ctx) =>
        (ctx.data.tenant_id as any).eq("tenant-1"),
    });

    expect(set[symMeta].rules[0]!.condition).toEqual({
      type: "eq",
      left: { type: "field", on: "context", path: ["tenant_id"] },
      right: { type: "literal", value: "tenant-1" },
    });
  });

  test("defaults to literal true when no if is provided", () => {
    const set = policies().allow(User, "view", Document);
    expect(set[symMeta].rules[0]!.condition).toEqual({
      type: "literal",
      value: true,
    });
  });
});
