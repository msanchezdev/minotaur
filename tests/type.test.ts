import { describe, expect, expectTypeOf, test } from "bun:test";
import { type } from "../src/type";

describe("attr", () => {
  test("string", () => {
    const stringAttr = attr.string();
    // Assertions
    expect(stringAttr.type).toEqual("string");
    // Type tests
    expectTypeOf(stringAttr.type).toExtend<"string">();
    expectTypeOf<typeof stringAttr['_']['output']>().toExtend<string>();
  });

  test("number", () => {
    const numberAttr = attr.number();
    // Assertions
    expect(numberAttr.type).toEqual("number");
    // Type tests
    expectTypeOf(numberAttr.type).toExtend<"number">();
    expectTypeOf<typeof numberAttr['_']['output']>().toExtend<number>();
  });

  test("boolean", () => {
    const booleanAttr = attr.boolean();
    // Assertions
    expect(booleanAttr.type).toEqual("boolean");
    // Type tests
    expectTypeOf(booleanAttr.type).toExtend<"boolean">();
    expectTypeOf<typeof booleanAttr['_']['output']>().toExtend<boolean>();
  });

  test("date", () => {
    const dateAttr = attr.date();
    // Assertions
    expect(dateAttr.type).toEqual("date");
    // Type tests
    expectTypeOf(dateAttr.type).toExtend<"date">();
    expectTypeOf<typeof dateAttr['_']['output']>().toExtend<Date>();
  });
});
