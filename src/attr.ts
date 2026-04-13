import type { NumberExpr, BooleanExpr, DateExpr, StringExpr } from "./expr";

export type AnyAttributeDef = AttributeDef<any, any>;
export type AttributeDefMap = Record<string, AnyAttributeDef>;

export interface AttributeDef<Output = unknown, Input = Output> {
  /**
   * @deprecated not deprecated, type helper only
   */
  _: {
    input: Input;
    output: Output;
  };
  type: string;
}

function attribute<Output = unknown, Input = Output>(def: {
  type: string;
}): AttributeDef<Output, Input> {
  return { _: {} as any, ...def };
}

export type AttributeDefs =
  | StringAttributeDef
  | NumberAttributeDef
  | BooleanAttributeDef
  | DateAttributeDef;

export type Attribute<T extends AttributeDefs> = {
  string: StringExpr;
  number: NumberExpr;
  boolean: BooleanExpr;
  date: DateExpr;
}[T["type"]];

// ============================================================================
// String
// ============================================================================

interface StringAttributeDef extends AttributeDef<string> {
  type: "string";
}

function string() {
  return attribute({
    type: "string",
  }) as StringAttributeDef;
}

// ============================================================================
// Number
// ============================================================================

interface NumberAttributeDef extends AttributeDef<number> {
  type: "number";
}

function number() {
  return attribute({
    type: "number",
  }) as NumberAttributeDef;
}

// ============================================================================
// Boolean
// ============================================================================

interface BooleanAttributeDef extends AttributeDef<boolean> {
  type: "boolean";
}

function boolean() {
  return attribute({
    type: "boolean",
  }) as BooleanAttributeDef;
}

// ============================================================================
// Date
// ============================================================================

interface DateAttributeDef extends AttributeDef<Date> {
  type: "date";
}

function date() {
  return attribute({
    type: "date",
  }) as DateAttributeDef;
}

export const attr = {
  string,
  number,
  boolean,
  date,
};
