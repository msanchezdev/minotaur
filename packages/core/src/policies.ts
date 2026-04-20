import type { DataTypeMap, DataTypeMapExpr } from "./datatype";
import type { AnyEntity } from "./entity";
import type { BooleanResolvingExpr } from "./expr/base";
import type { EntityExpr } from "./expr/entity";
import type { AnyRule, Rule } from "./rule";

export interface PolicySet<Rules extends AnyRule = AnyRule> {
  allow<
    Actor extends AnyEntity,
    const Action extends string,
    Resource extends AnyEntity,
    Data extends DataTypeMap = {},
  >(
    actor: Actor,
    action: Action | Action[],
    resource: Resource,
    options?: PolicyOptions<Actor, Action, Resource, Data>,
  ): PolicySet<Rules | Rule<Actor, Action, Resource>>;
}

export interface PolicyContext<Data extends DataTypeMap> {
  data: DataTypeMapExpr<Data>;
}

export interface PolicyOptions<
  Actor extends AnyEntity,
  Action extends string,
  Resource extends AnyEntity,
  Data extends DataTypeMap = {},
> {
  data?: Data;
  if(
    actor: EntityExpr<
      Actor,
      {
        Actor: Actor;
      }
    >,
    resource: EntityExpr<
      Resource,
      {
        Actor: Actor;
      }
    >,
    ctx: PolicyContext<Data>,
  ): BooleanResolvingExpr;
}

export type PolicySetRules<T extends PolicySet> =
  T extends PolicySet<infer Rules> ? Rules : never;

export function policies(): PolicySet {
  const context = {};

  const builder: PolicySet = {
    allow() {
      return builder;
    },
  };

  return builder;
}
