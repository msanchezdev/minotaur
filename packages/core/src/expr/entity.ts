import type { DataTypeMapExpr } from "../datatype";
import {
  resolveEntityRef,
  type AnyEntity,
  type RelationMap,
  type UnwrapEntityRef,
} from "../entity";
import type { MinotaurTypeError } from "../error";
import { symMeta } from "../symbols";
import {
  createFieldExpression,
  type CompiledFieldExpr,
  type Expr,
  type ExprInternals,
  type FieldExprDef,
  type BooleanResolvingExpr,
} from "./base";
import {
  createBooleanExpr,
  and as andExpr,
  or as orExpr,
  not as notExpr,
} from "./boolean";
import type { BooleanExpr } from "./boolean";

export type CompiledEntityExpr = CompiledFieldExpr;

export type EntityExprDef = FieldExprDef;

export interface EntityExprOptions {
  Actor: AnyEntity;
}

type EntityExprAttributes<E extends AnyEntity> = DataTypeMapExpr<
  E[typeof symMeta]["attributes"]
>;

type EntityExprRelations<
  E extends AnyEntity,
  Opts extends EntityExprOptions,
> = {
  [K in keyof E[typeof symMeta]["relations"] & string]: EntityExpr<
    Extract<
      UnwrapEntityRef<
        (E[typeof symMeta]["relations"] & RelationMap)[K]
      >,
      AnyEntity
    >,
    Opts
  >;
};

export type EntityExpr<
  E extends AnyEntity,
  Opts extends EntityExprOptions,
> = Expr<
  ExprInternals<
    Opts["Actor"][typeof symMeta]["name"] extends E[typeof symMeta]["name"]
      ? true
      : MinotaurTypeError<`'${E[typeof symMeta]["name"]}' is not compatible with actor '${Opts["Actor"][typeof symMeta]["name"]}'`>,
    E,
    CompiledEntityExpr
  >
> &
  EntityExprRelations<E, Opts> &
  EntityExprAttributes<E> & {
    and(...others: BooleanResolvingExpr[]): BooleanExpr;
    or(...others: BooleanResolvingExpr[]): BooleanExpr;
    not(): BooleanExpr;
    /** "Can the actor perform `action` on the entity at this path?" (recursive sub-check). */
    can(action: string): BooleanExpr;
  };

const baseMethods = new Set([
  "_",
  "get",
  "compile",
  "eq",
  "neq",
  "and",
  "or",
  "not",
  "can",
]);

export function createEntityExpr<
  E extends AnyEntity,
  Opts extends EntityExprOptions,
>(entity: E, def: EntityExprDef): EntityExpr<E, Opts> {
  const meta = entity[symMeta];
  const cache = new Map<string, unknown>();

  const base: Record<string | symbol, any> = {
    _: {} as any,
    get() {
      throw new Error("EntityExpr.get() is not evaluable");
    },
    compile() {
      return { type: "field", on: def.on, path: def.path };
    },
    eq() {
      throw new Error("EntityExpr.eq() not implemented");
    },
    neq() {
      throw new Error("EntityExpr.neq() not implemented");
    },
    // The entity expr is itself a membership predicate (it compiles to a
    // relation `field`), so it must be the first operand of any combination —
    // `o.member.or(o.admin)` means "member OR admin", not just "admin".
    and(...others: BooleanResolvingExpr[]) {
      return andExpr(base as BooleanExpr, ...others);
    },
    or(...others: BooleanResolvingExpr[]) {
      return orExpr(base as BooleanExpr, ...others);
    },
    not() {
      return notExpr(base as BooleanExpr);
    },
    can(action: string) {
      // `doc.org.can("admin")` → resolve the entity at this path, then check.
      return createBooleanExpr({
        type: "check",
        action,
        on: def.on,
        path: def.path,
      });
    },
  };

  const proxy = new Proxy(base, {
    get(target, property) {
      if (typeof property === "symbol" || baseMethods.has(property)) {
        return target[property];
      }
      if (cache.has(property)) return cache.get(property);

      if (property in meta.attributes) {
        const dataType = meta.attributes[property]!;
        const expr = createFieldExpression(
          { type: "field", on: def.on, path: [...def.path, property] },
          dataType,
        );
        cache.set(property, expr);
        return expr;
      }

      if (property in meta.relations) {
        const ref = meta.relations[property]!;
        // TODO(MNTR-Check-Engine): full relation-traversal semantics belong
        // to the Check Engine epic; for now we surface a placeholder
        // EntityExpr with the path extended so types and compile output
        // stay coherent.
        const related = resolveEntityRef(ref);
        const expr = createEntityExpr(related, {
          on: def.on,
          path: [...def.path, property],
          type: "field",
        });
        cache.set(property, expr);
        return expr;
      }

      throw new Error(
        `'${property}' is not an attribute or relation of '${meta.name}'`,
      );
    },
  });

  return proxy as EntityExpr<E, Opts>;
}
