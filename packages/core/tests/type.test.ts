import { describe, expect, expectTypeOf, test } from "bun:test";
import { t, type DataTypeOutput } from "../src/datatype";
import { symMeta } from "../src/symbols";

describe("attr", () => {
  test("string", () => {
    const stringAttr = t.string();
    // Assertions
    expect(stringAttr[symMeta].type).toEqual("string");
    // Type tests
    expectTypeOf<DataTypeOutput<typeof stringAttr>>().toExtend<string>();
  });

  test("number", () => {
    const numberAttr = t.number();
    // Assertions
    expect(numberAttr[symMeta].type).toEqual("number");
    // Type tests
    expectTypeOf<DataTypeOutput<typeof numberAttr>>().toExtend<number>();
  });

  test("boolean", () => {
    const booleanAttr = t.boolean();
    // Assertions
    expect(booleanAttr[symMeta].type).toEqual("boolean");
    // Type tests
    expectTypeOf<DataTypeOutput<typeof booleanAttr>>().toExtend<boolean>();
  });

  test("date", () => {
    const dateAttr = t.date();
    // Assertions
    expect(dateAttr[symMeta].type).toEqual("date");
    // Type tests
    expectTypeOf<DataTypeOutput<typeof dateAttr>>().toExtend<Date>();
  });
});
