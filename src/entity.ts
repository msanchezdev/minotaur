import type { AttributeDefMap, Attribute } from "./attributes";

const errorSym = Symbol();
type MinauthzTypeError<E extends string> = {
  [errorSym]: E;
};

export type AnyEntityDef = EntityDef<any, any, any>;
export type AnyEntityRef =
  | AnyEntityDef
  | (() => AnyEntityDef)
  | (AnyEntityDef | (() => AnyEntityDef))[];
export type EntityDefMap = Record<string, AnyEntityRef>;

export interface EntityDef<
  Name extends string = string,
  Attributes extends AttributeDefMap = {},
  Relations extends EntityDefMap = {},
> {
  name: Name;
  attributes: Attributes;
  relations: Relations;
}

type UnwrapEntity<T> = T extends AnyEntityDef
  ? T
  : T extends (infer Item)[]
    ? UnwrapEntity<Item>
    : T extends () => infer E
      ? E extends AnyEntityDef
        ? E
        : never
      : never;

export type Entity<T extends AnyEntityDef> = {
  _: {
    type: "entity";
    name: T["name"];
  };
} & {
  [K in keyof T["relations"]]: Entity<UnwrapEntity<T["relations"][K]>>;
} & {
  [K in keyof T["attributes"]]: Attribute<T["attributes"][K]>;
};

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
        isActor(): this is Opts["Actor"];
      }
    : {
        /** @deprecated not deprecated, just not valid in this context */
        isActor: MinauthzTypeError<`${T["name"]} does not hold relation to ${Opts["Actor"]["name"]}`>;
      });

export function entity<
  Name extends string,
  Attributes extends AttributeDefMap = {},
  Relations extends EntityDefMap = {},
>(
  name: Name,
  opts: {
    attributes?: Attributes;
    relations?: Relations;
  } = {},
): EntityDef<Name, Attributes, Relations> {
  return {
    name,
    attributes: (opts.attributes || {}) as Attributes,
    relations: (opts?.relations || {}) as Relations,
  };
}

export function getEntityName(entity: AnyEntityDef | (() => AnyEntityDef)) {
  if (typeof entity === "function") return entity().name;
  return entity.name;
}
