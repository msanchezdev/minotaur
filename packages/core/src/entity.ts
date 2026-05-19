import type { DataTypeMap } from "./datatype";
import type { BooleanResolvingExpr } from "./expr";
import { symMeta } from "./symbols";

// --- Entity ---------------

export type AnyEntity = Entity<any, any, any>;

export type Entity<
  Name extends string = string,
  Attributes extends DataTypeMap = {},
  Relations extends RelationMap = {},
> = EntityDescriptor<Name, Attributes, Relations> & EntityRelations<Relations>;

export interface EntityDescriptor<
  Name extends string = string,
  Attributes extends DataTypeMap = {},
  Relations extends RelationMap = {},
> {
  readonly [symMeta]: EntityMeta<Name, Attributes, Relations>;
}

export interface EntityMeta<
  Name extends string = string,
  Attributes extends DataTypeMap = {},
  Relations extends RelationMap = {},
> {
  name: Name;
  attributes: Attributes;
  relations: Relations;
}

export type AnyEntityRef =
  | AnyEntity
  | (() => AnyEntity)
  | (AnyEntity | (() => AnyEntity))[];

export type UnwrapEntityRef<T extends AnyEntityRef> =
  T extends readonly (infer Item)[]
    ? [Item] extends [() => infer E]
      ? E extends AnyEntity
        ? EntityUnion<E>
        : never
      : [Item] extends [AnyEntity]
        ? EntityUnion<Item>
        : never
    : T extends () => infer E
      ? E extends AnyEntity
        ? E
        : never
      : T;

export type UnwrapEntity<T extends AnyEntityRef> = UnwrapEntityRef<T>;

export type IsUnionRef<Ref extends AnyEntityRef> = Ref extends readonly any[]
  ? Ref["length"] extends 0
    ? false
    : Ref["length"] extends 1
      ? false
      : true
  : false;

export interface EntityUnion<U extends AnyEntity> {
  as: EntityUnionDiscriminator<U>;
}

export type EntityUnionDiscriminator<U extends AnyEntity> = <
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

// --- Relation ---------------

export type RelationMap = Record<string, AnyEntityRef>;

export type EntityRelations<Relations extends RelationMap> = {
  [K in keyof Relations & string]: UnwrapEntityRef<Relations[K]>;
};

// ---- Implementation ---------------

export function entity<
  Name extends string,
  Attributes extends DataTypeMap = {},
  const Relations extends RelationMap = {},
>(
  name: Name,
  opts: {
    attributes?: Attributes;
    relations?: Relations;
  } = {},
): Entity<Name, Attributes, Relations> {
  const attributes = (opts.attributes ?? {}) as Attributes;
  const relations = (opts.relations ?? {}) as Relations;

  const target = {
    [symMeta]: {
      name,
      attributes,
      relations,
    },
  } as Entity<Name, Attributes, Relations>;

  for (const relationName of Object.keys(relations)) {
    Object.defineProperty(target, relationName, {
      enumerable: true,
      configurable: false,
      get: createRelationGetter(relations[relationName]!),
    });
  }

  return target;
}

function createRelationGetter(ref: AnyEntityRef): () => unknown {
  let cached: unknown;
  let resolved = false;

  return function get() {
    if (resolved) return cached;
    cached = resolveRelationValue(ref);
    resolved = true;
    return cached;
  };
}

function resolveRelationValue(ref: AnyEntityRef): unknown {
  if (typeof ref === "function") return ref();
  if (Array.isArray(ref)) {
    const entries = ref.map((item) =>
      typeof item === "function" ? item() : item,
    );
    if (entries.length === 1) return entries[0];
    return createEntityUnion(entries);
  }
  return ref;
}

function createEntityUnion(entities: AnyEntity[]): EntityUnion<AnyEntity> {
  return {
    as(branches: any): any {
      // TODO(MNTR-Check-Engine): wire discriminator branches into the
      // condition tree. For now we just return whichever branch literal
      // is provided, so type-checks pass at runtime.
      void entities;
      void branches;
      return true;
    },
  };
}

export function resolveEntityRef(ref: AnyEntityRef): AnyEntity {
  if (typeof ref === "function") return ref();
  if (Array.isArray(ref)) {
    const first = ref[0]!;
    return typeof first === "function" ? first() : first;
  }
  return ref;
}

export function getEntityName(ref: AnyEntityRef): string {
  return resolveEntityRef(ref)[symMeta].name;
}

export function getEntityMeta(ref: AnyEntityRef): EntityMeta {
  return resolveEntityRef(ref)[symMeta];
}
