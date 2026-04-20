import { describe, expect, expectTypeOf, test } from "bun:test";
import { createLiteralExpr } from "../../src/expr/base";
import { createBooleanExpr, type BooleanExpr } from "../../src/expr/boolean";

describe("boolean", () => {
  test("value", () => {
    // Runtime
    expect(createLiteralExpr(true).get()).toEqual(true);
    expect(createLiteralExpr(false).get()).toEqual(false);
    // Compile
    expect(createLiteralExpr(true).compile()).toEqual({
      type: "literal",
      value: true,
    });
    // Type
    expectTypeOf(createLiteralExpr(true)).toExtend<BooleanExpr>();
  });

  test(".eq()", () => {
    // Runtime
    expect(createLiteralExpr(true).eq(createLiteralExpr(true)).get()).toEqual(
      true,
    );
    expect(createLiteralExpr(false).eq(true).get()).toEqual(false);
    // Compile
    expect(createLiteralExpr(true).eq(true).compile()).toEqual({
      type: "eq",
      left: createLiteralExpr(true).compile(),
      right: createLiteralExpr(true).compile(),
    });
    // Type
    expectTypeOf(createLiteralExpr(false).eq(true)).toExtend<BooleanExpr>();
  });

  test(".neq()", () => {
    // Runtime
    expect(createLiteralExpr(true).neq(createLiteralExpr(true)).get()).toEqual(
      false,
    );
    expect(createLiteralExpr(false).neq(true).get()).toEqual(true);
    // Compile
    expect(createLiteralExpr(true).neq(true).compile()).toEqual({
      type: "neq",
      left: createLiteralExpr(true).compile(),
      right: createLiteralExpr(true).compile(),
    });
    // Type
    expectTypeOf(createLiteralExpr(false).neq(true)).toExtend<BooleanExpr>();
  });

  test(".and()", () => {
    const falsyExpr = createBooleanExpr({
      type: "and",
      conditions: [createLiteralExpr(true), createLiteralExpr(false)],
    });
    const truthyExpr = createLiteralExpr(true).and(createLiteralExpr(true));
    const chainedExpr = createLiteralExpr(true)
      .and(true, true, createLiteralExpr(true))
      .and(true);

    // Runtime
    expect(falsyExpr.get()).toEqual(false);
    expect(truthyExpr.get()).toEqual(true);
    expect(chainedExpr.get()).toEqual(true);
    // Compile
    expect(falsyExpr.compile()).toEqual({
      type: "and",
      conditions: [
        createLiteralExpr(true).compile(),
        createLiteralExpr(false).compile(),
      ],
    });
    // Type
    expectTypeOf(createLiteralExpr(true).and(true)).toExtend<BooleanExpr>();
  });

  test(".or()", () => {
    const falsyExpr = createBooleanExpr({
      type: "or",
      conditions: [createLiteralExpr(false), createLiteralExpr(false)],
    });
    const truthyExpr = createLiteralExpr(true).or(createLiteralExpr(false));
    const chainedExpr = createLiteralExpr(true)
      .or(false, false, createLiteralExpr(true))
      .or(true);

    // Runtime
    expect(falsyExpr.get()).toEqual(false);
    expect(truthyExpr.get()).toEqual(true);
    expect(chainedExpr.get()).toEqual(true);
    // Compile
    expect(falsyExpr.compile()).toEqual({
      type: "or",
      conditions: [
        createLiteralExpr(false).compile(),
        createLiteralExpr(false).compile(),
      ],
    });
    // Type
    expectTypeOf(createLiteralExpr(false).or(true)).toExtend<BooleanExpr>();
  });

  test(".not()", () => {
    // Runtime
    expect(createLiteralExpr(true).not().get()).toEqual(false);
    // Compile
    expect(createLiteralExpr(true).not().compile()).toEqual({
      type: "not",
      condition: {
        type: "literal",
        value: true,
      },
    });
    // Type
    expectTypeOf(createLiteralExpr(false).not()).toExtend<BooleanExpr>();
  });
});
