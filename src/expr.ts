import type { Attribute } from "./attributes";
import type { AnyEntityDef, type UnwrapEntity } from "./entity";
import type { MinotaurTypeError } from "./error";

export type Expr<Output = unknown, Input = Output> = {
  _: {
    input: Input;
    output: Output;
  };
  eq(value: Input): BooleanExpr;
  equals(value: Input): BooleanExpr;
};


function createExpr() {
  return new Proxy({}, {
    get() {
      return createExpr();
    }
  })
}

// ============================================================================
// Entity Expression
// ============================================================================

export type EntityExpr<
  T extends AnyEntityDef,
  Opts extends {
    Actor: AnyEntityDef;
  },
> = {
  _: {
    type: "entity";
    name: T["name"];
  };
} & {
  [K in keyof T["relations"]]: EntityExpr<
    UnwrapEntity<T["relations"][K]>,
    Opts
  >;
} & {
  [K in keyof T["attributes"]]: Attribute<T["attributes"][K]>;
} & (Opts["Actor"] extends T
    ? {
        isActor(): BooleanExpr;
      }
    : {
        /** @deprecated not deprecated, just not valid in this context */
        isActor: MinotaurTypeError<`${T["name"]} does not hold relation to ${Opts["Actor"]["name"]}`>;
      });

export function createEntityExpr<
  E extends AnyEntityDef,
  Opts extends {
    Actor: AnyEntityDef;
  },
>(): EntityExpr<E, { Actor: Opts["Actor"] }> {
  return createExpr();
}

// ============================================================================
// Action Expression
// ============================================================================

export interface ActionExpr<Action extends string> extends Expr<
  boolean,
  Action
> {}

export function createActionExpr<
  const Action extends string,
>(): ActionExpr<Action> {
  return {} as any;
}

// ============================================================================
// String Expression
// ============================================================================

export interface StringExpr extends Expr<string> {}

export function createStringExpr(): StringExpr {
  return {} as any;
}

// ============================================================================
// Number Expression
// ============================================================================

export interface NumberExpr extends Expr<number> {
  gt(value: number): BooleanExpr;
  gte(value: number): BooleanExpr;
  lt(value: number): BooleanExpr;
  lte(value: number): BooleanExpr;
}

export function createNumberExpr(): NumberExpr {
  return {} as any;
}

// ============================================================================
// Boolean Expression
// ============================================================================

export interface BooleanExpr extends Expr<boolean> {}

export function createBooleanExpr(): BooleanExpr {
  return {} as any;
}

// ============================================================================
// Date Expression
// ============================================================================

export interface DateExpr extends Expr<Date> {}

export function createDateExpr(): DateExpr {
  return {} as any;
}
