import type { AnyEntityDef } from "./entity";
import type { BooleanResolvingExpr } from "./expr/base";
import type { EntityExpr } from "./expr/entity";

export interface PolicySet {
  allow<
    Actor extends AnyEntityDef,
    const Action extends string,
    Resource extends AnyEntityDef,
  >(
    actor: Actor,
    action: Action | Action[],
    resource: Resource,
    options?: PolicyOptions<Actor, Action, Resource>,
  ): PolicySet;
}

export interface PolicyContext {
  data: any;
}

export interface PolicyOptions<
  Actor extends AnyEntityDef,
  Action extends string,
  Resource extends AnyEntityDef,
> {
  data?: any;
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
    ctx: PolicyContext,
  ): BooleanResolvingExpr;
}

export function policies(): PolicySet {
  const context = {};

  const builder: PolicySet = {
    allow() {
      return builder;
    },
  };

  return builder;
}
