import type { DataTypeMapExpr } from "../datatype";
import type { AnyEntity, UnwrapEntity } from "../entity";
import type { MinotaurTypeError } from "../error";
import type {
  CompiledFieldExpr,
  Expr,
  ExprInternals,
  FieldExprDef,
  BooleanResolvingExpr,
} from "./base";
import type { BooleanExpr } from "./boolean";

export type CompiledEntityExpr = CompiledFieldExpr;

export type EntityExprDef = FieldExprDef;

export interface EntityExprOptions {
  Actor: AnyEntity;
}

type EntityExprAttributes<E extends AnyEntity> = DataTypeMapExpr<
  E["attributes"]
>;

type EntityExprRelations<
  E extends AnyEntity,
  Opts extends EntityExprOptions,
> = {
  [K in keyof E["relations"]]: EntityExpr<
    UnwrapEntity<E["relations"][K]>,
    Opts
  >;
};

export type EntityExpr<
  E extends AnyEntity,
  Opts extends EntityExprOptions,
> = Expr<
  ExprInternals<
    Opts["Actor"]["name"] extends E["name"]
      ? true
      : MinotaurTypeError<`'${E["name"]}' is not compatible with actor '${Opts["Actor"]["name"]}'`>,
    E,
    CompiledEntityExpr
  >
> &
  EntityExprRelations<E, Opts> &
  EntityExprAttributes<E> & {
    // can(action: ActionsBy<E>): BooleanExpr;
    and(...others: BooleanResolvingExpr[]): BooleanExpr;
    or(...others: BooleanResolvingExpr[]): BooleanExpr;
    not(): BooleanExpr;
  };

export function createEntityExpr<
  E extends AnyEntity,
  Opts extends EntityExprOptions,
>(def: EntityExprDef): EntityExpr<E, Opts> {
  const cache: Record<string, any> = {};
  return new Proxy(
    {
      get() {
        throw new Error("EntityExpr.get() not implemented");
      },
      eq() {
        throw new Error("EntityExpr.get() not implemented");
      },
      neq() {
        throw new Error("EntityExpr.neq() not implemented");
      },
      and() {},
      or() {},
      not() {},
      compile() {
        return {
          type: "field",
          on: def.on,
          path: def.path,
        };
      },
    },
    {
      get(target, property) {
        // if (typeof property === "symbol") return undefined;
        // if (property in cache) return cache[property];
        // if (property in def.attributes)
        //   return (cache[property] = createExprForValue(
        //     def.attributes[property],
        //   ));
        throw new Error(`accessing ${property as string}`);
      },
    },
  );
}
