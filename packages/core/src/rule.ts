// import type { CompiledExpr } from "./compiled";
// import { getEntityName, type AnyEntityDef } from "./entity";
// import { createEntityExpr, type EntityExpr } from "./expr";
//
// export type CheckCallback<
//   Actor extends AnyEntityDef,
//   Resource extends AnyEntityDef,
//   Rules extends AnyRule[],
// > = (
//   actor: EntityExpr<Actor, { Actor: Actor }, Rules>,
//   resource: EntityExpr<Resource, { Actor: Actor }, Rules>,
// ) => BooleanResolvingExpr;

import type { AnyEntity } from "./entity";
import type { Expr } from "./expr/base";

// // ============================================================================
// // Actor-first entry: allow(Entity) / deny(Entity)
// // ============================================================================
// interface ActorChain<Actor extends AnyEntityDef> {
//   to<const Action extends string>(
//     ...action: Action[]
//   ): ActionChain<Actor, Action>;
// }
//
// function createActorChain<Actor extends AnyEntityDef>(
//   mode: RuleMode,
//   actor: Actor,
// ): ActorChain<Actor> {
//   return {
//     to<const Action extends string>(...actions: Action[]) {
//       return createActionChain(mode, actor, actions);
//     },
//   };
// }
//
// export function allow<Actor extends AnyEntityDef>(
//   actor: Actor,
// ): ActorChain<Actor> {
//   return createActorChain("allow", actor);
// }
//
// export function deny<Actor extends AnyEntityDef>(
//   actor: Actor,
// ): ActorChain<Actor> {
//   return createActorChain("deny", actor);
// }
//
// // ============================================================================
// // Action chain — returned after .to()
// // ============================================================================
//
// export interface ActionChain<
//   Actor extends AnyEntityDef,
//   Action extends string,
// > {
//   a<Resource extends AnyEntityDef>(
//     resource: Resource,
//   ): TerminalChain<Actor, Action, Resource>;
//   an<Resource extends AnyEntityDef>(
//     resource: Resource,
//   ): TerminalChain<Actor, Action, Resource>;
// }
//
// export function createActionChain<
//   Actor extends AnyEntityDef,
//   const Action extends string,
// >(mode: RuleMode, actor: Actor, action: Action[]): ActionChain<Actor, Action> {
//   const terminal = <Resource extends AnyEntityDef>(resource: Resource) =>
//     createTerminalChain(mode, actor, action, resource);
//
//   return {
//     a: terminal,
//     an: terminal,
//   };
// }
//
// // ============================================================================
// // Terminal chain — .if() / .where() / .unless() / .and()
// //
// // This is the end of every chain. It holds a reference to the rule
// // and appends conditions to it.
// // ============================================================================
//
// type AnyTerminalChain = TerminalChain<any, any, any, any, any>;
//
// interface TerminalChain<
//   Actor extends AnyEntityDef,
//   Action extends string,
//   Resource extends AnyEntityDef,
//   BuiltRule extends AnyRule = Rule<Actor, Action, Resource>,
//   Rules extends AnyRule[] = [],
// > {
//   _: {
//     rule: BuiltRule;
//   };
//
//   if(
//     cb: CheckCallback<Actor, Resource, Rules>,
//   ): TerminalChain<Actor, Action, Resource>;
//   // where(
//   //   cb: CheckCallback<Actor, Action, Resource>,
//   // ): TerminalChain<Actor, Action, Resource>;
//   // unless(
//   //   cb: CheckCallback<Actor, Action, Resource>,
//   // ): TerminalChain<Actor, Action, Resource>;
//   // and(
//   //   cb: CheckCallback<Actor, Action, Resource>,
//   // ): TerminalChain<Actor, Action, Resource>;
//   // or(
//   //   cb: CheckCallback<Actor, Action, Resource>,
//   // ): TerminalChain<Actor, Action, Resource>;
//   finish(): Rule<Actor, Action, Resource>;
// }
//
// type RuleOf<T> = T extends { _: { rule: infer R } } ? R : never;
//
// type ValidateChains<
//   Chains extends readonly AnyTerminalChain[],
//   AccRules extends AnyRule[] = [],
// > = Chains extends [infer First, ...infer Rest extends AnyTerminalChain[]]
//   ? First extends TerminalChain<
//       infer Actor,
//       infer Action,
//       infer Resource,
//       infer Rule,
//       any
//     >
//     ? // Rebuild chain with correct context
//       [
//         TerminalChain<Actor, Action, Resource, Rule, AccRules>,
//         ...ValidateChains<Rest, [...AccRules, Rule]>,
//       ]
//     : never
//   : Chains;
//
// function createTerminalChain<
//   Actor extends AnyEntityDef,
//   const Action extends string,
//   Resource extends AnyEntityDef,
// >(
//   mode: RuleMode,
//   actor: Actor,
//   action: Action[],
//   resource: Resource,
// ): TerminalChain<Actor, Action, Resource> {
//   return null as any;
//   // const rule = createRule(mode, actor, action, resource);
//   // const actorExpr = createEntityExpr<
//   //   Actor,
//   //   {
//   //     Actor: Actor;
//   //   }
//   // >(actor);
//   // const resourceExpr = createEntityExpr<
//   //   Resource,
//   //   {
//   //     Actor: Actor;
//   //   }
//   // >(resource);
//   // const chain: TerminalChain<Actor, Action, Resource> = {
//   //   if(cb) {
//   //     if (!cb) throw new Error("No predicate provided to .if()");
//   //     const condition = cb(actorExpr, resourceExpr);
//   //     rule.conditions ??= [];
//   //     rule.conditions.push(condition.compile());
//   //     return chain;
//   //   },
//   //   // where(cb) {
//   //   //   return chain;
//   //   // },
//   //   // unless(cb) {
//   //   //   return chain;
//   //   // },
//   //   // and(cb) {
//   //   //   if (!cb) throw new Error("No predicate provided to .if()");
//   //   //   const condition = cb(actorExpr, resourceExpr);
//   //   //   rule.conditions ??= [];
//   //   //   rule.conditions.push(condition.compile());
//   //   //   return chain;
//   //   // },
//   //   // or(cb) {
//   //   //   if (!cb) throw new Error("No predicate provided to .if()");
//   //   //   const condition = cb(actorExpr, resourceExpr);
//   //   //   rule.conditions ??= [];
//   //   //   rule.conditions.push(condition.compile());
//   //   //   return chain;
//   //   // },
//   //   finish() {
//   //     return rule;
//   //   },
//   // };
//   //
//   // return chain;
// }
//
// // ============================================================================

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
  actor: Actor["name"];
  action: Action[];
  resource: Resource["name"];
  condition: Expr;
}

export type AnyRule = Rule<any, any, any>;
//
// export type ActionsBy<
//   E extends AnyEntityDef,
//   Rules extends readonly AnyRule[],
// > = Extract<Rules[number], Rule<E, string, AnyEntityDef>>["_"]["action"];
//
// export type ActionsFor<
//   E extends AnyEntityDef,
//   Rules extends readonly AnyRule[],
// > = Extract<Rules[number], Rule<AnyEntityDef, string, E>>["_"]["action"];
//
// function createRule<
//   Actor extends AnyEntityDef,
//   const Action extends string,
//   Resource extends AnyEntityDef,
// >(
//   mode: RuleMode,
//   actor: Actor,
//   action: Action[],
//   resource: Resource,
// ): Rule<Actor, Action, Resource> {
//   return {
//     _: {} as any,
//     mode,
//     actor: getEntityName(actor),
//     action,
//     resource: getEntityName(resource),
//   };
// }
//
// type Policies<Rules extends readonly AnyTerminalChain[]> = ReturnType<
//   Rules[number]["finish"]
// >;
//
// export function policies<const Chains extends readonly AnyTerminalChain[]>(
//   rules: ValidateChains<Chains>,
// ): {
//   [K in keyof Chains]: RuleOf<Chains[K]>;
// } {
//   return null as any;
// }
