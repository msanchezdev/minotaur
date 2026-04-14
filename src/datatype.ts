// import type { CompiledBooleanExpr } from "./compiled";
// import type { Expr, ExprInternals } from "./expr/base";
//
// interface DataTypeDefinition<
//   Opts extends {
//     CreateDef: any;
//     ExprType: any;
//   },
// > {
//   createExpr(def: Opts["CreateDef"]): Opts['ExprType'];
// }
//
// export function defineDataType<CreateDef, ExprType>(
//   definition: DataTypeDefinition<{
//     CreateDef: CreateDef;
//     ExprType: ExprType
//   }>,
// ) {
//   return {
//     infer: {
//       Expr: undefined
//     }
//   }
// }

import type { Expr } from "./expr/base";
import type { BooleanExpr } from "./expr/boolean";
import type { DateExpr } from "./expr/date";
import type { NumberExpr } from "./expr/number";
import type { StringExpr } from "./expr/string";

export type DataTypeDefMap = Record<string, DataType<any>>;

export interface DataType<E extends Expr> {
  Expr: E;
}

// import type {
//   NumberExpr,
//   BooleanExpr,
//   DateExpr,
//   StringExpr,
//   Expr,
// } from "./expr";
//
// export type AnyDataTypeDef = DataTypeDef<any, any>;
// export type DataTypeDefMap = Record<string, AnyDataTypeDef>;
//
// export interface DataTypeDef<
//   Output = unknown,
//   Input = Output,
//   Expression extends Expr = Expr,
// > {
//   /**
//    * @deprecated not deprecated, type helper only
//    */
//   _: {
//     input: Input;
//     output: Output;
//     expr: Expression;
//   };
//   type: string;
// }
//
// export type DataTypeDefs = StringDef | NumberDef | BooleanDef | DateDef;
//
// export type Attribute<T extends DataTypeDefs> = {
//   string: StringExpr;
//   number: NumberExpr;
//   boolean: BooleanExpr;
//   date: DateExpr;
// }[T["type"]];
//
// // ============================================================================
// // String
// // ============================================================================
//
// interface StringDef extends DataTypeDef<string> {
//   type: "string";
// }
//
// function string() {
//   return base({
//     type: "string",
//   }) as StringDef;
// }
//
// // ============================================================================
// // Number
// // ============================================================================
//
// interface NumberDef extends DataTypeDef<number> {
//   type: "number";
// }
//
// function number() {
//   return base({
//     type: "number",
//   }) as NumberDef;
// }
//
// // ============================================================================
// // Boolean
// // ============================================================================
//
// interface BooleanDef extends DataTypeDef<boolean> {
//   type: "boolean";
// }
//
// function boolean() {
//   return base({
//     type: "boolean",
//   }) as BooleanDef;
// }
//
// // ============================================================================
// // Date
// // ============================================================================
//
// interface DateDef extends DataTypeDef<Date> {
//   type: "date";
// }
//
// function date() {
//   return base({
//     type: "date",
//   }) as DateDef;
// }

function boolean(): DataType<BooleanExpr> {
  return null as any;
}

function number(): DataType<NumberExpr> {
  return null as any;
}

function string(): DataType<StringExpr> {
  return null as any;
}

function date(): DataType<DateExpr> {
  return null as any;
}

export const t = {
  string,
  number,
  boolean,
  date,
};
