import { describe, expect, expectTypeOf, test } from "bun:test";
import { createLiteralExpr } from "../../src/expr/base";
import { type DateExpr } from "../../src/expr/date";
import type { BooleanExpr } from "../../src/expr/boolean";

const d1 = new Date("2024-01-01");
const d2 = new Date("2024-06-01");
const d1copy = new Date("2024-01-01");

describe("date", () => {
  test("value", () => {
    const val = createLiteralExpr(d1);
    // Runtime
    expect(val.get()).toEqual(d1);
    // Compile
    expect(val.compile()).toEqual({ type: "literal", value: d1 });
    // Type
    expectTypeOf(val).toExtend<DateExpr>();
  });

  test(".eq()", () => {
    const truthyExpr = createLiteralExpr(d1).eq(d1copy);
    const falsyExpr = createLiteralExpr(d1).eq(d2);
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "eq",
      left: createLiteralExpr(d1).compile(),
      right: createLiteralExpr(d1copy).compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });

  test(".neq()", () => {
    const truthyExpr = createLiteralExpr(d1).neq(d2);
    const falsyExpr = createLiteralExpr(d1).neq(d1copy);
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "neq",
      left: createLiteralExpr(d1).compile(),
      right: createLiteralExpr(d2).compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });

  test(".gt()", () => {
    const truthyExpr = createLiteralExpr(d2).gt(d1);
    const falsyExpr = createLiteralExpr(d1).gt(d2);
    const sameExpr = createLiteralExpr(d1).gt(d1copy);
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    expect(sameExpr.get()).toEqual(false);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "gt",
      left: createLiteralExpr(d2).compile(),
      right: createLiteralExpr(d1).compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });

  test(".gte()", () => {
    const truthyExpr = createLiteralExpr(d2).gte(d1);
    const falsyExpr = createLiteralExpr(d1).gte(d2);
    const sameExpr = createLiteralExpr(d1).gte(d1copy);
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    expect(sameExpr.get()).toEqual(true);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "gte",
      left: createLiteralExpr(d2).compile(),
      right: createLiteralExpr(d1).compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });

  test(".lt()", () => {
    const truthyExpr = createLiteralExpr(d1).lt(d2);
    const falsyExpr = createLiteralExpr(d2).lt(d1);
    const sameExpr = createLiteralExpr(d1).lt(d1copy);
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    expect(sameExpr.get()).toEqual(false);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "lt",
      left: createLiteralExpr(d1).compile(),
      right: createLiteralExpr(d2).compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });

  test(".lte()", () => {
    const truthyExpr = createLiteralExpr(d1).lte(d2);
    const falsyExpr = createLiteralExpr(d2).lte(d1);
    const sameExpr = createLiteralExpr(d1).lte(d1copy);
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    expect(sameExpr.get()).toEqual(true);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "lte",
      left: createLiteralExpr(d1).compile(),
      right: createLiteralExpr(d2).compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });
});
