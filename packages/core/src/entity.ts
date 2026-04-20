import type { DataTypeMap } from "./datatype";
import type { BooleanResolvingExpr } from "./expr";
import { symMeta, symRelation } from "./symbol";

export type AnyEntity = Entity<any, any, any>;

export type AnyEntityRef =
  | AnyEntity
  | (() => AnyEntity)
  | (AnyEntity | (() => AnyEntity))[];

export type EntityDefMap = Record<string, AnyEntityRef>;

export type IsUnionRef<Ref extends AnyEntityRef> = Ref extends readonly any[]
  ? Ref["length"] extends 0
    ? false
    : // : Ref["length"] extends 1
      //   ? false
      true
  : false;

export type UnwrapEntity<T> = T extends AnyEntity
  ? T
  : T extends (infer Item)[]
    ? UnwrapEntity<Item>
    : T extends () => infer E
      ? E extends AnyEntity
        ? E
        : never
      : never;

export interface EntityMeta<
  Name extends string = string,
  Attributes extends DataTypeMap = {},
> {
  name: Name;
  attributes: Attributes;
}

export interface RelationDescriptor<As extends string, To extends AnyEntity> {
  readonly [symRelation]: {
    type: "relation";
    as: As;
    to: To;
  };
}

export type RelationMap<Relations extends EntityDefMap> = {
  [K in keyof Relations & string]: Relation<K, Relations[K]>;
};

export type Relation<
  As extends string = string,
  Ref extends AnyEntityRef = AnyEntityRef,
> = RelationDescriptor<As, UnwrapEntity<Ref>> &
  (IsUnionRef<Ref> extends true
    ? UnionRelation<UnwrapEntity<Ref>>
    : TraversableRelations<UnwrapEntity<Ref>, As>);

export type RelationsOf<E extends AnyEntity> = {
  [K in keyof E & string]: E[K];
};

export type TraversableRelations<
  To extends AnyEntity,
  ParentAs extends string,
> = {
  [K in keyof RelationsOf<To>]: RelationsOf<To>[K] extends Relation<
    infer SubAs,
    infer SubRef
  >
    ? Relation<`${ParentAs}.${SubAs}`, SubRef>
    : never;
};

export interface UnionRelation<U extends AnyEntity> {
  as: UnionDiscriminator<U>;
}

export type UnionDiscriminator<U extends AnyEntity> = <
  Branches extends {
    [K in U[typeof symMeta]["name"]]:
      | boolean
      | ((
          entity: Extract<
            U,
            {
              [symMeta]: { name: K };
            }
          >,
        ) => BooleanResolvingExpr);
  },
>(
  branches: Branches,
) => BooleanResolvingExpr;

export type Entity<
  Name extends string = string,
  Attributes extends DataTypeMap = {},
  Relations extends EntityDefMap = {},
> = RelationMap<Relations> & {
  [symMeta]: EntityMeta<Name, Attributes>;
};

export function entity<
  Name extends string,
  Attributes extends DataTypeMap = {},
  const Relations extends EntityDefMap = {},
>(
  name: Name,
  opts: {
    attributes?: Attributes;
    relations?: Relations;
  } = {},
): Entity<Name, Attributes, Relations> {
  const relations = (opts.relations ?? {}) as Relations;
  const target = {
    [symMeta]: {
      name,
      attributes: (opts.attributes ?? {}) as Attributes,
    },
  } as Entity<Name, Attributes, Relations>;

  for (const relationName in opts?.relations || {}) {
    Object.defineProperty(target, relationName, {
      enumerable: true,
      configurable: false,
      get: createRelationGetter(relationName, relations[relationName]!, target),
    });
  }

  return target;
}

function createRelationGetter(
  as: string,
  ref: AnyEntityRef,
  owner: object,
): () => Relation {
  let cached: Relation | undefined;

  return function get() {
    if (cached) return cached;
    const to = resolveEntityRef(ref);
    cached = { type: "relation", as, to };
    return cached;
  };
}

function resolveEntityRef(ref: AnyEntityRef): AnyEntity {
  if (typeof ref === "function") return ref();
  if (Array.isArray(ref)) return resolveEntityRef(ref[0]!);
  return ref;
}

export function getEntityName(ref: AnyEntityRef): string {
  const resolved = resolveEntityRef(ref);
  return resolved[symMeta].name;
}

export function getEntityMeta(ref: AnyEntityRef): EntityMeta {
  const resolved = resolveEntityRef(ref);
  return resolved[symMeta];
}
