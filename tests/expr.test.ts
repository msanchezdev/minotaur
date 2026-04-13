import { describe, expect, expectTypeOf, test } from "bun:test";
import {
  createBooleanExpr,
  createLiteralExpr,
  type BooleanExpr,
  type NumberExpr,
} from "../src/expr";

describe("expressions", () => {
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
    });

    test(".neq()", () => {
      // Runtime
      expect(
        createLiteralExpr(true).neq(createLiteralExpr(true)).get(),
      ).toEqual(false);
      expect(createLiteralExpr(false).neq(true).get()).toEqual(true);
      // Compile
      expect(createLiteralExpr(true).neq(true).compile()).toEqual({
        type: "neq",
        left: createLiteralExpr(true).compile(),
        right: createLiteralExpr(true).compile(),
      });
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
    });
  });

  describe("number", () => {
    test("value", () => {
      // Runtime
      expect(createLiteralExpr(123).get()).toEqual(123);
      expect(createLiteralExpr(456).get()).toEqual(456);
      // Compile
      expect(createLiteralExpr(123).compile()).toEqual({
        type: "literal",
        value: 123,
      });
      // Type
      expectTypeOf(createLiteralExpr(123)).toExtend<NumberExpr>();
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
    });
  });

  describe("string", () => {
    test("value", () => {
      // Runtime
      expect(createLiteralExpr("hello").get()).toEqual("hello");
      expect(createLiteralExpr("world").get()).toEqual("world");
      // Compile
      expect(createLiteralExpr("hello").compile()).toEqual({
        type: "literal",
        value: "hello",
      });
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
    });
  });
});
