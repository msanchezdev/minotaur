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

import type { ArrayExpr } from "./expr/array";
import type { Expr, ExprOutput } from "./expr/base";
import type { BooleanExpr } from "./expr/boolean";
import type { DateExpr } from "./expr/date";
import type { NumberExpr } from "./expr/number";
import type { StringExpr } from "./expr/string";
import { symMeta } from "./symbols";

export type AnyDataType = DataType<any>;

export interface DataType<E extends Expr> {
  [symMeta]: {
    type: string;
    /** element type when `type` is "array". */
    element?: string;
  };
}

export type DataTypeExpr<T extends AnyDataType> =
  T extends DataType<infer E> ? E : never;

export type DataTypeOutput<T extends AnyDataType> =
  T extends DataType<infer E> ? ExprOutput<E> : unknown;

export type DataTypeMap = Record<string, AnyDataType>;

export type DataTypeMapExpr<D extends DataTypeMap> = {
  [K in keyof D]: DataTypeExpr<D[K]>;
};

export type DataTypeMapOutput<D extends DataTypeMap> = {
  [K in keyof D]: DataTypeOutput<D[K]>;
};

function boolean(): DataType<BooleanExpr> {
  return {
    [symMeta]: {
      type: "boolean",
    },
  };
}

function number(): DataType<NumberExpr> {
  return {
    [symMeta]: {
      type: "number",
    },
  };
}

function string(): DataType<StringExpr> {
  return {
    [symMeta]: {
      type: "string",
    },
  };
}

function date(): DataType<DateExpr> {
  return {
    [symMeta]: {
      type: "date",
    },
  };
}

function array<E extends AnyDataType>(
  element: E,
): DataType<ArrayExpr<DataTypeOutput<E>>> {
  return {
    [symMeta]: { type: "array", element: element[symMeta].type },
  } as DataType<ArrayExpr<DataTypeOutput<E>>>;
}

export const t = {
  string,
  number,
  boolean,
  date,
  array,
};
