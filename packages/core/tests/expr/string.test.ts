
import { describe, expect, expectTypeOf, test } from "bun:test";
import { createLiteralExpr } from "../../src/expr/base";
import type { StringExpr } from "../../src/expr/string";
import type { BooleanExpr } from "../../src/expr/boolean";

describe("string", () => {
  test("value", () => {
    const val = createLiteralExpr("hello");
    // Runtime
    expect(val.get()).toEqual("hello");
    expect(createLiteralExpr("world").get()).toEqual("world");
    // Compile
    expect(val.compile()).toEqual({
      type: "literal",
      value: "hello",
    });
    // Type
    expectTypeOf(val).toExtend<StringExpr>();
  });

  test(".eq()", () => {
    const truthyExpr = createLiteralExpr("hello").eq("hello");
    const falsyExpr = createLiteralExpr("hello").eq("world");
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "eq",
      left: createLiteralExpr("hello").compile(),
      right: createLiteralExpr("hello").compile(),
    });
    expect(falsyExpr.compile()).toEqual({
      type: "eq",
      left: createLiteralExpr("hello").compile(),
      right: createLiteralExpr("world").compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });

  test(".neq()", () => {
    const truthyExpr = createLiteralExpr("hello").neq("world");
    const falsyExpr = createLiteralExpr("hello").neq("hello");
    // Runtime
    expect(truthyExpr.get()).toEqual(true);
    expect(falsyExpr.get()).toEqual(false);
    // Compile
    expect(truthyExpr.compile()).toEqual({
      type: "neq",
      left: createLiteralExpr("hello").compile(),
      right: createLiteralExpr("world").compile(),
    });
    expect(falsyExpr.compile()).toEqual({
      type: "neq",
      left: createLiteralExpr("hello").compile(),
      right: createLiteralExpr("hello").compile(),
    });
    // Type
    expectTypeOf(truthyExpr).toExtend<BooleanExpr>();
  });
});
