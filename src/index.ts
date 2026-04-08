import {
  entity,
  getEntityName,
  type AnyEntityDef,
  type Entity,
  type EntityExpr,
} from "./entity";

interface Context<
  Actor extends AnyEntityDef = AnyEntityDef,
  Action extends string = string,
  Resource extends AnyEntityDef = AnyEntityDef,
> {
  actor: EntityExpr<
    Actor,
    {
      Actor: Actor;
    }
  >;
  action: Action;
  resource: EntityExpr<
    Resource,
    {
      Actor: Actor;
    }
  >;
}

type CheckCallback<
  Actor extends AnyEntityDef,
  Action extends string,
  Resource extends AnyEntityDef,
> = (ctx: Context<Actor, Action, Resource>) => boolean;

// ============================================================================
// Actor-first entry: allow(Entity) / deny(Entity)
// ============================================================================

type RuleMode = "allow" | "deny";

interface ActorChain<Actor extends AnyEntityDef> {
  to<const Action extends string>(
    ...action: Action[]
  ): ActionChain<Actor, Action>;
}

function createActorChain<Actor extends AnyEntityDef>(
  mode: RuleMode,
  actor: Actor,
): ActorChain<Actor> {
  return {
    to<const Action extends string>(...actions: Action[]) {
      return createActionChain(mode, actor, actions);
    },
  };
}

export function allow<Actor extends AnyEntityDef>(
  actor: Actor,
): ActorChain<Actor> {
  return createActorChain("allow", actor);
}

export function deny<Actor extends AnyEntityDef>(
  actor: Actor,
): ActorChain<Actor> {
  return createActorChain("deny", actor);
}

// ============================================================================
// Action chain — returned after .to()
// ============================================================================

export interface ActionChain<
  Actor extends AnyEntityDef,
  Action extends string,
> {
  a<Resource extends AnyEntityDef>(
    resource: Resource,
  ): TerminalChain<Actor, Action, Resource>;
  an<Resource extends AnyEntityDef>(
    resource: Resource,
  ): TerminalChain<Actor, Action, Resource>;
}

export function createActionChain<
  Actor extends AnyEntityDef,
  const Action extends string,
>(mode: RuleMode, actor: Actor, action: Action[]): ActionChain<Actor, Action> {
  const terminal = <Resource extends AnyEntityDef>(resource: Resource) =>
    createTerminalChain(mode, actor, action, resource);

  return {
    a: terminal,
    an: terminal,
  };
}

// ============================================================================
// Terminal chain — .if() / .where() / .unless() / .and()
//
// This is the end of every chain. It holds a reference to the rule
// and appends conditions to it.
// ============================================================================

interface TerminalChain<
  Actor extends AnyEntityDef,
  Action extends string,
  Resource extends AnyEntityDef,
> {
  if(
    cb: CheckCallback<Actor, Action, Resource>,
  ): TerminalChain<Actor, Action, Resource>;
  where(
    cb: CheckCallback<Actor, Action, Resource>,
  ): TerminalChain<Actor, Action, Resource>;
  unless(
    cb: CheckCallback<Actor, Action, Resource>,
  ): TerminalChain<Actor, Action, Resource>;
  and(
    cb: CheckCallback<Actor, Action, Resource>,
  ): TerminalChain<Actor, Action, Resource>;
  or(
    cb: CheckCallback<Actor, Action, Resource>,
  ): TerminalChain<Actor, Action, Resource>;
  finish(): Rule<Actor, Action, Resource>;
}

function createTerminalChain<
  Actor extends AnyEntityDef,
  const Action extends string,
  Resource extends AnyEntityDef,
>(mode: RuleMode, actor: Actor, action: Action[], resource: Resource) {
  const rule = createRule(mode, actor, action, resource);
  const chain: TerminalChain<Actor, Action, Resource> = {
    if(cb) {
      return chain;
    },
    where(cb) {
      return chain;
    },
    unless(cb) {
      return chain;
    },
    and(cb) {
      return chain;
    },
    or(cb) {
      return chain;
    },
    finish() {
      return rule;
    },
  };

  return chain;
}

// ============================================================================

interface Rule<
  Actor extends AnyEntityDef,
  Action extends string,
  Resource extends AnyEntityDef,
> {
  mode: RuleMode;
  actor: Actor["name"];
  action: Action[];
  resource: Resource["name"];
}

function createRule<
  Actor extends AnyEntityDef,
  const Action extends string,
  Resource extends AnyEntityDef,
>(
  mode: RuleMode,
  actor: Actor,
  action: Action[],
  resource: Resource,
): Rule<Actor, Action, Resource> {
  return {
    mode,
    actor: getEntityName(actor),
    action,
    resource: getEntityName(resource),
  };
}

const User = entity("User");
const Service = entity("Service");

const Folder = entity("Folder", {
  relations: {
    owner: [User, Service],
    shared_with: User,
    managed_by: Service,
    parent: () => Folder,
  },
});

const rule = allow(User)
  .to("rename", "create", "download")
  .a(Folder)
  .if(({ resource }) => resource.parent.shared_with.isActor())
  .if(({ resource }) => resource.parent.owner.isActor())
  .if(({ resource }) => resource.parent.isActor())
  .finish();
console.log(rule);
