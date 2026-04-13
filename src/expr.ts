import type { Attribute, AttributeDefs } from "./attr";
import type {
  CompiledBooleanExpr,
  CompiledLiteralExpr,
  CompiledExpr,
  type LiteralValue,
} from "./compiled";
import type { AnyEntityDef, UnwrapEntity } from "./entity";
import type { MinotaurTypeError } from "./error";

/**
 * Internal phantom types for inference
 */
export interface ExprInternals<
  Output = unknown,
  Input = Output,
  Compiled extends CompiledExpr = CompiledExpr,
> {
  input: Input;
  output: Output;
  compiled: Compiled;
}

/**
 * Base Expr - shared by all expression types
 */
export interface Expr<Internals extends ExprInternals = ExprInternals> {
  _: Internals;
  get(): Internals["output"];
  compile(): Internals["compiled"];
  eq(
    value:
      | Internals["input"]
      | Expr<
          ExprInternals<
            Internals["output"],
            Internals["input"],
            Internals["compiled"]
          >
        >,
  ): BooleanExpr;
  neq(
    value:
      | Internals["input"]
      | Expr<
          ExprInternals<
            Internals["output"],
            Internals["input"],
            Internals["compiled"]
          >
        >,
  ): BooleanExpr;
}

function isExpr(value: unknown): value is Expr {
  return (
    value !== null &&
    typeof value === "object" &&
    "_" in value &&
    (value as any).compile === "function"
  );
}

function toExpr(value: unknown): Expr {
  if (isExpr(value)) {
    return value;
  }

  // TODO: revisit this any, maybe we can constrain the toExpr(value) typing
  return createLiteralExpr(value as any);
}

// ============================================================================
// Literal Expression
// ============================================================================

export interface LiteralExpr<
  T extends LiteralValue = LiteralValue,
> extends Expr<ExprInternals<T, T, CompiledLiteralExpr<T>>> {}

export function createLiteralExpr(value: boolean): BooleanExpr;
export function createLiteralExpr(value: unknown): unknown {
  if (typeof value === "boolean") {
    return createBooleanExpr({
      type: "literal",
      value,
    });
  }
}

// ============================================================================
// Boolean Expression
// ============================================================================

export interface BooleanExpr extends Expr<
  ExprInternals<boolean, boolean, CompiledBooleanExpr>
> {
  and(...others: BooleanExpr[]): BooleanExpr;
  or(...others: BooleanExpr[]): BooleanExpr;
  not(): BooleanExpr;
}

type BooleanExprDef =
  | { type: "literal"; value: boolean } // LiteralExpr<boolean>
  | { type: "and"; conditions: BooleanExpr[] } // AndExpr
  | { type: "or"; conditions: BooleanExpr[] } // OrExpr
  | { type: "not"; condition: BooleanExpr } // NotExpr
  | { type: "eq"; left: Expr; right: Expr } // EqExpr
  | { type: "neq"; left: Expr; right: Expr } // NeqExpr
  | { type: "gt"; left: Expr; right: Expr } // GtExpr
  | { type: "gte"; left: Expr; right: Expr } // GteExpr
  | { type: "lt"; left: Expr; right: Expr } // LtExpr
  | { type: "lte"; left: Expr; right: Expr }; // LteExpr

export function createBooleanExpr(def: BooleanExprDef): BooleanExpr {
  const expr: BooleanExpr = {
    _: {} as any,
    get() {
      switch(def.type) {
        case 'literal': return def.value;
        case 'and': return def.conditions.every(condition => condition.get())
        case 'or': return def.conditions.some(condition => condition.get())
        case 'not': return !def.condition.get();
        case 'eq': return def.left.get() === def.right.get();
        case 'neq': return def.left.get() !== def.right.get();
        case 'gt': return (def.left.get() as number) > (def.right.get() as number);
        case 'gte': return (def.left.get() as number) >= (def.right.get() as number);
        case 'lt': return (def.left.get() as number) < (def.right.get() as number);
        case 'lte': return (def.left.get() as number) <= (def.right.get() as number);
      }
    },
    compile() {
      switch (def.type) {
        case "literal":
          return { type: "literal", value: def.value };
        case "and":
          return {
            type: "and",
            conditions: def.conditions.map((c) => c.compile()),
          };
        case "or":
          return {
            type: "or",
            conditions: def.conditions.map((c) => c.compile()),
          };
        case "not":
          return { type: "not", condition: def.condition.compile() };
        case "eq":
        case "neq":
        case "gt":
        case "gte":
        case "lt":
        case "lte":
          return {
            type: def.type,
            left: def.left.compile(),
            right: def.right.compile(),
          };
      }
    },
    and(...conditions) {
      return createBooleanExpr({
        type: 'and',
        conditions
      })
    },
    or(...conditions) {
      return createBooleanExpr({
        type: 'or',
        conditions
      })
    },
    not() {
      return createBooleanExpr({
        type: 'not',
        condition: expr
      })
    },
    eq(value: boolean) {
      return createBooleanExpr({
        type: "eq",
        left: expr,
        right: toExpr(value),
      });
    },
    neq(value) {
      return createBooleanExpr({
        type: 'neq',
        left: expr,
        right: toExpr(value)
      })
    },
  };

  return expr;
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
>(def: E): EntityExpr<E, { Actor: Opts["Actor"] }> {
  const cache: Record<string, any> = {};
  return new Proxy(
    {},
    {
      get(target, property) {
        if (typeof property === "symbol") return undefined;
        if (property in cache) return cache[property];
        if (property in def.attributes)
          return (cache[property] = createAttributeExpr(
            def.attributes[property],
          ));
      },
    },
  );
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
// Atttribute Expression
// ============================================================================

export function createAttributeExpr<Attr extends AttributeDefs>(
  def: Attr,
): Attribute<Attr> {
  if (def.type === "string") return createStringExpr();
  if (def.type === "number") return createNumberExpr();
  if (def.type === "boolean") return createBooleanExpr();
  if (def.type === "date") return createStringExpr();
  throw new Error(`Invalid attribute definition: unknown type "${def.type}"`);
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

export function createNumberExpr(opts: { path: string[] }): NumberExpr {
  return {
    gt(value) {
      return createBooleanExpr();
    },
    gte(value) {
      return createBooleanExpr();
    },
    lt(value) {
      return createBooleanExpr();
    },
    lte(value) {
      return createBooleanExpr();
    },
    eq(value) {
      return createBooleanExpr();
    },
    neq(value) {
      return createBooleanExpr();
    },
  };
}

// ============================================================================
// Date Expression
// ============================================================================

export interface DateExpr extends Expr<Date> {}

export function createDateExpr(): DateExpr {
  return {} as any;
}
