import type { DataTypeMap } from "./datatype";
import type { BooleanResolvingExpr } from "./expr";
import { symMeta } from "./symbols";

// --- Entity ---------------

export type AnyEntity = Entity<any, any, any>;

export type Entity<
  Name extends string = string,
  Attributes extends DataTypeMap = {},
  Relations extends RelationMap = {},
> = EntityDescriptor<Name, Attributes> & EntityRelations<Relations>;

export interface EntityDescriptor<
  Name extends string = string,
  Attributes extends DataTypeMap = {},
> {
  readonly [symMeta]: EntityMeta<Name, Attributes>;
}

export interface EntityMeta<
  Name extends string = string,
  Attributes extends DataTypeMap = {},
> {
  name: Name;
  attributes: Attributes;
}

export type AnyEntityRef =
  | AnyEntity
  | (() => AnyEntity)
  | (AnyEntity | (() => AnyEntity))[];

export type UnwrapEntityRef<T extends AnyEntityRef> =
  T extends readonly (infer Item)[]
    ? [Item] extends [() => AnyEntity]
      ? "_fn_"
      : [Item] extends [AnyEntity]
        ? EntityUnion<Item>
        : "_impossible_"
    : //   ?
      //   : T extends () => infer E
      //     ? E extends AnyEntity
      //       ? E
      //       : never
      T;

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

// export type RelationsOf<E extends AnyEntity> = {
//   [K in keyof E & string]: E[K];
// };
//
// export type TraversableRelations<
//   To extends AnyEntity,
//   ParentAs extends string,
// > = {
//   [K in keyof RelationsOf<To>]: RelationsOf<To>[K] extends Relation<
//     infer SubAs,
//     infer SubRef
//   >
//     ? Relation<`${ParentAs}.${SubAs}`, SubRef>
//     : never;
// };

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
  //   const relations = (opts.relations ?? {}) as Relations;
  //   const target = {
  //     [symMeta]: {
  //       name,
  //       attributes: (opts.attributes ?? {}) as Attributes,
  //     },
  //   } as Entity<Name, Attributes, Relations>;
  //
  //   for (const relationName in opts?.relations || {}) {
  //     Object.defineProperty(target, relationName, {
  //       enumerable: true,
  //       configurable: false,
  //       get: createRelationGetter(relationName, relations[relationName]!, target),
  //     });
  //   }
  //
  //   return target;
}

// function createRelationGetter(
//   as: string,
//   ref: AnyEntityRef,
//   owner: object,
// ): () => Relation {
//   let cached: Relation | undefined;
//
//   return function get() {
//     if (cached) return cached;
//     const to = resolveEntityRef(ref);
//     cached = { type: "relation", as, to };
//     return cached;
//   };
// }
//
// function resolveEntityRef(ref: AnyEntityRef): AnyEntity {
//   if (typeof ref === "function") return ref();
//   if (Array.isArray(ref)) return resolveEntityRef(ref[0]!);
//   return ref;
// }
//
// export function getEntityName(ref: AnyEntityRef): string {
//   const resolved = resolveEntityRef(ref);
//   return resolved[symMeta].name;
// }
//
// export function getEntityMeta(ref: AnyEntityRef): EntityMeta {
//   const resolved = resolveEntityRef(ref);
//   return resolved[symMeta];
// }
