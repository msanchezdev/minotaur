import type { AnyEntity } from "./entity";
import type { CompiledExpr } from "./expr/base";
import type { symMeta } from "./symbols";

// Fluent-chain API removed in MNTR-0001; the canonical API is policies().allow(...).

type RuleMode = "allow" | "deny";

export interface Rule<
  Actor extends AnyEntity,
  Action extends string,
  Resource extends AnyEntity,
> {
  _: {
    actor: Actor;
    action: Action;
    resource: Resource;
  };
  mode: RuleMode;
  actor: Actor[typeof symMeta]["name"];
  action: Action[];
  resource: Resource[typeof symMeta]["name"];
  condition: CompiledExpr;
}

export type AnyRule = Rule<any, any, any>;
