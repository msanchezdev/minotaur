import { describe, expect, expectTypeOf, test } from "bun:test";
import {
  createBooleanExpr,
  createLiteralExpr,
  type BooleanExpr,
} from "../src/expr";

describe("expressions", () => {
  describe("literal", () => {
    test("get", () => {
      const expr = createLiteralExpr(true);
      expect(expr.get()).toEqual(true);
      // Type assertions
      expectTypeOf(createLiteralExpr(true)).toExtend<BooleanExpr>();
    });

    test("compile", () => {
      const expr = createLiteralExpr(true);
      expect(expr.compile()).toEqual({
        type: "literal",
        value: true,
      });
    });
  });

  describe("boolean", () => {
    test("and", () => {
      const falsyExpr = createBooleanExpr({
        type: "and",
        conditions: [createLiteralExpr(true), createLiteralExpr(false)],
      });
      const truthyExpr = createLiteralExpr(true).and(createLiteralExpr(true));
      // Runtime
      expect(falsyExpr.get()).toEqual(false);
      expect(truthyExpr.get()).toEqual(true);
      // Compile
      expect(falsyExpr.compile()).toEqual({
        type: "and",
        conditions: [
          {
            type: "literal",
            value: true,
          },
          {
            type: "literal",
            value: false,
          },
        ],
      });
      // Types
      expectTypeOf(
        createBooleanExpr({
          type: "and",
          conditions: [createLiteralExpr(true), createLiteralExpr(false)],
        }),
      ).toExtend<BooleanExpr>();
    });

    test("or", () => {
      const falsyExpr = createBooleanExpr({
        type: "or",
        conditions: [createLiteralExpr(false), createLiteralExpr(false)],
      });
      const truthyExpr = createLiteralExpr(false).and(createLiteralExpr(true));
      // Runtime
      expect(falsyExpr.get()).toEqual(false);
      expect(truthyExpr.get()).toEqual(true);
      // Compile
      expect(falsyExpr.compile()).toEqual({
        type: "or",
        conditions: [
          {
            type: "literal",
            value: false,
          },
          {
            type: "literal",
            value: false,
          },
        ],
      });
      // Types
      expectTypeOf(
        createBooleanExpr({
          type: "or",
          conditions: [createLiteralExpr(true), createLiteralExpr(false)],
        }),
      ).toExtend<BooleanExpr>();
    });
  });
  // describe("boolean", () => {
  //   test("get", () => {
  //     const expr = createBooleanExpr({ value: false });
  //     expect(expr.get()).toEqual(false);
  //     expect(expr.compile()).toEqual({
  //       type: "literal",
  //       value: false
  //     });
  //
  //     const expr2 = createBooleanExpr({ value: true });
  //     expect(expr2.get()).toEqual(true);
  //     expect(expr2.compile()).toEqual({
  //       type: "literal",
  //       value: true
  //     });
  //   });
  //
  //   test('equals', () => {
  //     const falseExpr = createBooleanExpr({ value: false });
  //     const trueExpr = createBooleanExpr({ value: true });
  //     expect(falseExpr.equals(true).get()).toEqual(false);
  //     expect(falseExpr.equals(true).compile()).toMatchObject({
  //       type: "equals",
  //       left: falseExpr.compile(),
  //       right: trueExpr.compile()
  //     });
  //
  //     expect(falseExpr.equals(false).get()).toEqual(true);
  //     expect(falseExpr.equals(false).compile()).toEqual({
  //       type: "equals",
  //       left: falseExpr.compile(),
  //       right: falseExpr.compile()
  //     });
  //   })
  // });
});
