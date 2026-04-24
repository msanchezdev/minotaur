import { describe, expect, expectTypeOf, test } from "bun:test";
import { createLiteralExpr } from "../../src/expr/base";
import type { NumberExpr } from "../../src/expr/number";
import type { BooleanExpr } from "../../src/expr/boolean";

describe("number", () => {
  test("value", () => {
    const val = createLiteralExpr(123);
    // Runtime
    expect(val.get()).toEqual(123);
    // Compile
    expect(val.compile()).toEqual({
      type: "literal",
      value: 123,
    });
    // Type
    expectTypeOf(val).toExtend<NumberExpr>();
  });

  test(".eq()", () => {
    const truthyExpr = createLiteralExpr(123).eq(123);
    const falsyExpr = createLiteralExpr(123).eq(456);
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "eq",
      left: createLiteralExpr(123).compile(),
      right: createLiteralExpr(123).compile(),
    });
    expect(falsyExpr.compile()).toEqual({
      type: "eq",
      left: createLiteralExpr(123).compile(),
      right: createLiteralExpr(456).compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });

  test(".neq()", () => {
    const truthyExpr = createLiteralExpr(123).neq(456);
    const falsyExpr = createLiteralExpr(123).neq(123);
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "neq",
      left: createLiteralExpr(123).compile(),
      right: createLiteralExpr(456).compile(),
    });
    expect(falsyExpr.compile()).toEqual({
      type: "neq",
      left: createLiteralExpr(123).compile(),
      right: createLiteralExpr(123).compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });

  test(".gt()", () => {
    const truthyExpr = createLiteralExpr(456).gt(123);
    const falsyExpr = createLiteralExpr(123).gt(456);
    const sameExpr = createLiteralExpr(456).gt(456);
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    expect(sameExpr.get()).toEqual(false);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "gt",
      left: createLiteralExpr(456).compile(),
      right: createLiteralExpr(123).compile(),
    });
    expect(falsyExpr.compile()).toEqual({
      type: "gt",
      left: createLiteralExpr(123).compile(),
      right: createLiteralExpr(456).compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });

  test(".gte()", () => {
    const truthyExpr = createLiteralExpr(456).gte(123);
    const falsyExpr = createLiteralExpr(123).gte(456);
    const sameExpr = createLiteralExpr(456).gte(456);
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    expect(sameExpr.get()).toEqual(true);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "gte",
      left: createLiteralExpr(456).compile(),
      right: createLiteralExpr(123).compile(),
    });
    expect(falsyExpr.compile()).toEqual({
      type: "gte",
      left: createLiteralExpr(123).compile(),
      right: createLiteralExpr(456).compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });

  test(".lt()", () => {
    const truthyExpr = createLiteralExpr(123).lt(456);
    const falsyExpr = createLiteralExpr(456).lt(123);
    const sameExpr = createLiteralExpr(123).lt(123);
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    expect(sameExpr.get()).toEqual(false);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "lt",
      left: createLiteralExpr(123).compile(),
      right: createLiteralExpr(456).compile(),
    });
    expect(falsyExpr.compile()).toEqual({
      type: "lt",
      left: createLiteralExpr(456).compile(),
      right: createLiteralExpr(123).compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });

  test(".lte()", () => {
    const truthyExpr = createLiteralExpr(123).lte(456);
    const falsyExpr = createLiteralExpr(456).lte(123);
    const sameExpr = createLiteralExpr(456).lte(456);
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    expect(sameExpr.get()).toEqual(true);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "lte",
      left: createLiteralExpr(123).compile(),
      right: createLiteralExpr(456).compile(),
    });
    expect(falsyExpr.compile()).toEqual({
      type: "lte",
      left: createLiteralExpr(456).compile(),
      right: createLiteralExpr(123).compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });
});
