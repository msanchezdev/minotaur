export type AnyAttributeDef = AttributeDef<any, any>;
export type AttributeDefMap = Record<string, AnyAttributeDef>;

export interface AttributeDef<Output = unknown, Input = Output> {
  _: {
    input: Input;
    output: Output;
  };
  type: string;
}

function attribute(def: {
  type: string;
}) {
  return { ...def }
}

export type Attribute<T extends AnyAttributeDef> = {

}

// ============================================================================
// String
// ============================================================================

interface StringAttributeDef extends AttributeDef<string> {
  type: 'string';
}

function string() {
  return attribute({
    type: 'string',
  })
}

// ============================================================================
// Number
// ============================================================================

interface NumberAttributeDef extends AttributeDef<number> {
  type: 'number';
}

function number() {
  return attribute({
    type: 'number',
  })
}

// ============================================================================
// Boolean
// ============================================================================

interface BooleanAttributeDef extends AttributeDef<boolean> {
  type: 'boolean';
}

function boolean() {
  return attribute({
    type: 'boolean',
  })
}

// ============================================================================
// Date
// ============================================================================

interface DateAttributeDef extends AttributeDef<Date> {
  type: 'date';
}

function date() {
  return attribute({
    type: 'date',
  })
}

export const attr = {
  string,
  number,
  boolean,
  date,
}
