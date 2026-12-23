import type { Schema } from "./schema";

export interface EntityRef {
  type: string;
  /** Anything `assertValidId` accepts; other ids are refused. */
  id: string;
}

/**
 * A tuple subject: either a concrete entity, or a userset `type:id#relation`
 * (e.g. `group:eng#member` — "everyone in the eng group's member set").
 */
export interface SubjectRef extends EntityRef {
  relation?: string;
}

export interface Tuple {
  entity: EntityRef;
  relation: string;
  subject: SubjectRef;
}

export type AttributeValue = string | number | boolean | Date | AttributeValue[];

export interface AttributeRecord {
  entity: EntityRef;
  values: Record<string, AttributeValue>;
}

/** Opaque, adapter-owned base64 token marking a point in storage history. */
export type Zookie = string;

export interface ConsistencyOptions {
  /** If set, the read must reflect at least this zookie's state. */
  atLeastAsFresh?: Zookie;
  /** If true, read from the freshest committed state. */
  fullyConsistent?: boolean;
}

export interface ReadTuplesFilter {
  entity?: { type: string; id?: string };
  relation?: string;
  subject?: { type: string; id?: string };
}

export interface ReadAttributesFilter {
  entity: EntityRef;
  /** If omitted, return all attributes for the entity. */
  attributes?: string[];
}

export interface WriteResult {
  /** Zookie reflecting the new state after this write. */
  zookie: Zookie;
}

export interface StorageCapabilities {
  /** True when the adapter can serve reads at a historical zookie. */
  snapshots: boolean;
}

/**
 * Every method that takes an entity id must refuse invalid ones with
 * `assertValidId`, and must keep all other ids apart: build keys with
 * `encodeKey`, or keep each part in its own column. `runStorageConformance`
 * tests both.
 */
export interface Storage {
  /** Adapter identifier — `"memory"`, `"sql:postgres"`, etc. Used in zookie payloads. */
  readonly name: string;

  /** Feature flags the conformance suite uses to skip groups it can't satisfy. */
  readonly capabilities: StorageCapabilities;

  /** Bind a schema; tuple writes are validated against it. Required before write/read. */
  setSchema(schema: Schema): Promise<void>;

  /** Read tuples matching the filter, honoring consistency options. */
  readTuples(
    filter: ReadTuplesFilter,
    opts?: ConsistencyOptions,
  ): Promise<Tuple[]>;

  /** Read attributes for a single entity. Returns null when the entity has no record. */
  readAttributes(
    filter: ReadAttributesFilter,
    opts?: ConsistencyOptions,
  ): Promise<AttributeRecord | null>;

  /** Insert tuples. Idempotent on exact-match duplicates. */
  writeTuples(tuples: Tuple[]): Promise<WriteResult>;

  /** Remove tuples. Missing tuples are silently ignored. */
  deleteTuples(tuples: Tuple[]): Promise<WriteResult>;

  /** Upsert attributes. Merges into existing record for the entity. */
  writeAttributes(records: AttributeRecord[]): Promise<WriteResult>;
}

export type { Schema };
