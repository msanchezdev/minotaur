import type { DataTypeMap, DataTypeMapExpr } from "./datatype";
import type { AnyEntity } from "./entity";
import {
  createFieldExpression,
  toExpr,
  type BooleanResolvingExpr,
  type Expr,
} from "./expr/base";
import { createEntityExpr, type EntityExpr } from "./expr/entity";
import type { AnyRule, Rule } from "./rule";
import { symMeta } from "./symbols";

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
  deny<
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
  readonly [symMeta]: {
    rules: AnyRule[];
  };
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
  if?(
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

function createDataProxy(
  data: DataTypeMap,
): Record<string, unknown> {
  const cache = new Map<string, unknown>();
  return new Proxy(
    {},
    {
      get(_target, property) {
        if (typeof property === "symbol") return undefined;
        if (cache.has(property)) return cache.get(property);
        if (!(property in data)) {
          throw new Error(`'${property}' is not declared in policy 'data'`);
        }
        const expr = createFieldExpression(
          { type: "field", on: "context", path: [property] },
          data[property]!,
        );
        cache.set(property, expr);
        return expr;
      },
    },
  ) as Record<string, unknown>;
}

export function policies(): PolicySet {
  const rules: AnyRule[] = [];

  function addRule(
    mode: "allow" | "deny",
    actor: AnyEntity,
    action: string | string[],
    resource: AnyEntity,
    options?: {
      data?: DataTypeMap;
      if?: (actor: any, resource: any, ctx: any) => any;
    },
  ): void {
    const actions = Array.isArray(action) ? action : [action];
    const actorExpr = createEntityExpr(actor, {
      type: "field",
      on: "actor",
      path: [],
    });
    const resourceExpr = createEntityExpr(resource, {
      type: "field",
      on: "resource",
      path: [],
    });
    const data = (options?.data ?? {}) as DataTypeMap;
    const ctx: PolicyContext<DataTypeMap> = {
      data: createDataProxy(data) as DataTypeMapExpr<DataTypeMap>,
    };

    const conditionExpr = options?.if
      ? options.if(actorExpr, resourceExpr, ctx)
      : true;
    const condition = toExpr<Expr>(conditionExpr).compile();

    rules.push({
      _: {} as any,
      mode,
      actor: actor[symMeta].name,
      action: actions,
      resource: resource[symMeta].name,
      condition,
      // Non-public: read by compileSchema to populate contextFields on the IR rule.
      dataDef: data,
    } as AnyRule & { dataDef: DataTypeMap });
  }

  const builder: PolicySet = {
    [symMeta]: { rules },
    allow(actor, action, resource, options) {
      addRule("allow", actor, action, resource, options as any);
      return builder as any;
    },
    deny(actor, action, resource, options) {
      addRule("deny", actor, action, resource, options as any);
      return builder as any;
    },
  };

  return builder;
}
