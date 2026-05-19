import { describe, expect, test } from "bun:test";
import { t } from "../../src/datatype";
import { createFieldExpression } from "../../src/expr/base";
import type { BooleanExpr } from "../../src/expr/boolean";
import type { DateExpr } from "../../src/expr/date";
import type { NumberExpr } from "../../src/expr/number";
import type { StringExpr } from "../../src/expr/string";

describe("createFieldExpression", () => {
  test("string", () => {
    const expr = createFieldExpression(
      { type: "field", on: "actor", path: ["email"] },
      t.string(),
    );
    expect(expr.compile()).toEqual({
      type: "field",
      on: "actor",
      path: ["email"],
    });
    // narrow type
    const _typed: StringExpr = expr;
    void _typed;
  });

  test("number", () => {
    const expr = createFieldExpression(
      { type: "field", on: "actor", path: ["trust_level"] },
      t.number(),
    );
    expect(expr.compile()).toEqual({
      type: "field",
      on: "actor",
      path: ["trust_level"],
    });
    const _typed: NumberExpr = expr;
    void _typed;
  });

  test("boolean", () => {
    const expr = createFieldExpression(
      { type: "field", on: "context", path: ["enabled"] },
      t.boolean(),
    );
    expect(expr.compile()).toEqual({
      type: "field",
      on: "context",
      path: ["enabled"],
    });
    const _typed: BooleanExpr = expr;
    void _typed;
  });

  test("date", () => {
    const expr = createFieldExpression(
      { type: "field", on: "resource", path: ["created_at"] },
      t.date(),
    );
    expect(expr.compile()).toEqual({
      type: "field",
      on: "resource",
      path: ["created_at"],
    });
    const _typed: DateExpr = expr;
    void _typed;
  });
});
