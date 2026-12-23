import type { DataTypeMap } from "./datatype";
import { encodeKey } from "./id";
import { symMeta, symRelation } from "./symbols";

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

// --- Userset reference ---------------
// Accessing a relation on an entity (e.g. `Group.member`) yields a single-hop
// userset reference — "the subjects of group#member" — usable as a relation
// target. Multi-hop (`Group.member.x`) is intentionally unsupported: express
// the traversal in a policy condition instead.
export interface RelationRef {
  readonly [symRelation]: { entity: AnyEntity; relation: string };
}

export function isRelationRef(value: unknown): value is RelationRef {
  return (
    value != null &&
    typeof value === "object" &&
    (value as { [symRelation]?: unknown })[symRelation] !== undefined
  );
}

export type AnyEntityRef =
  | AnyEntity
  | RelationRef
  | (() => AnyEntity | RelationRef)
  | (AnyEntity | RelationRef | (() => AnyEntity | RelationRef))[];

// A polymorphic relation (`[User, Bot]`) unwraps to the union of its entity
// types. Polymorphic relations are identity-only in conditions: usable as a
// boolean (`folder.owner`), but type-specific attribute access is not offered —
// model that with monomorphic relations or per-actor-type policies instead.
export type UnwrapEntityRef<T extends AnyEntityRef> =
  T extends readonly (infer Item)[]
    ? Item extends AnyEntityRef
      ? UnwrapEntityRef<Item>
      : never
    : T extends () => infer E
      ? E extends AnyEntityRef
        ? UnwrapEntityRef<E>
        : never
      : T extends AnyEntity
        ? T
        : never;

export type UnwrapEntity<T extends AnyEntityRef> = UnwrapEntityRef<T>;

// --- Relation ---------------

export type RelationMap = Record<string, AnyEntityRef>;

export type EntityRelations<Relations extends RelationMap> = {
  [K in keyof Relations & string]: RelationRef;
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
      get: createRelationRefGetter(target, relationName),
    });
  }

  return target;
}

function createRelationRefGetter(
  entity: AnyEntity,
  relation: string,
): () => RelationRef {
  let cached: RelationRef | undefined;
  return function get() {
    if (!cached) cached = createRelationRef(entity, relation);
    return cached;
  };
}

function createRelationRef(entity: AnyEntity, relation: string): RelationRef {
  const meta = { entity, relation };
  return new Proxy({ [symRelation]: meta } as RelationRef, {
    get(_target, prop) {
      if (prop === symRelation) return meta;
      if (typeof prop === "symbol") return undefined;
      // A string property here is an attempted second hop (e.g. Group.member.x).
      throw new Error(
        `Multi-hop userset targets are not supported: ` +
          `'${entity[symMeta].name}.${relation}.${String(prop)}'. ` +
          `Express the traversal in a policy condition instead.`,
      );
    },
  });
}

export function resolveEntityRef(ref: AnyEntityRef): AnyEntity {
  return resolveRef(ref, new Set());
}

function resolveRef(ref: AnyEntityRef, seen: Set<string>): AnyEntity {
  if (typeof ref === "function") return resolveRef(ref(), seen);
  if (Array.isArray(ref)) return resolveRef(ref[0]!, seen);
  if (isRelationRef(ref)) {
    const { entity, relation } = ref[symRelation];
    const key = encodeKey(entity[symMeta].name, relation);
    // A userset whose own target loops back on itself resolves to its entity.
    if (seen.has(key)) return entity;
    seen.add(key);
    const targetRef = entity[symMeta].relations[relation] as AnyEntityRef;
    return resolveRef(targetRef, seen);
  }
  return ref as AnyEntity;
}

export function getEntityName(ref: AnyEntityRef): string {
  return resolveEntityRef(ref)[symMeta].name;
}

export function getEntityMeta(ref: AnyEntityRef): EntityMeta {
  return resolveEntityRef(ref)[symMeta];
}
