import type { AttributeDefMap, Attribute } from "./attributes";

export type AnyEntityDef = EntityDef<any, any, any>;
export type EntityDefMap = Record<string, AnyEntityDef | (() => AnyEntityDef)>;

export interface EntityDef<
  Name extends string = string,
  Attributes extends AttributeDefMap = {},
  Relations extends EntityDefMap = {},
> {
  name: Name;
  attributes: Attributes;
  relations: Relations;
}

export type Entity<T extends AnyEntityDef> = {
  [K in keyof T["relations"]]: Entity<T["relations"][K]>;
} & {
  [K in keyof T["attributes"]]: Attribute<T["attributes"][K]>;
};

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
