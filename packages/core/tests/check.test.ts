import { createEngine, type EngineStorage } from "../src/check";
import { runCheckConformance, type Seed } from "../src/check-conformance";
import type {
  AttributeRecord,
  AttributeValue,
  ReadAttributesFilter,
  ReadTuplesFilter,
  Tuple,
} from "../src/storage";

// A read-only in-memory storage seeded from fixture data — keeps this test
// self-contained (no dependency on the storage-memory package).
function seededStorage(seed: Seed): EngineStorage {
  return {
    async readTuples(filter: ReadTuplesFilter): Promise<Tuple[]> {
      return seed.tuples.filter((tp) => {
        if (filter.entity) {
          if (filter.entity.type && tp.entity.type !== filter.entity.type) return false;
          if (filter.entity.id && tp.entity.id !== filter.entity.id) return false;
        }
        if (filter.relation && tp.relation !== filter.relation) return false;
        if (filter.subject) {
          if (filter.subject.type && tp.subject.type !== filter.subject.type) return false;
          if (filter.subject.id && tp.subject.id !== filter.subject.id) return false;
        }
        return true;
      });
    },
    async readAttributes(
      filter: ReadAttributesFilter,
    ): Promise<AttributeRecord | null> {
      const rec = seed.attributes.find(
        (a) =>
          a.entity.type === filter.entity.type && a.entity.id === filter.entity.id,
      );
      if (!rec) return null;
      if (!filter.attributes) return rec;
      const values: Record<string, AttributeValue> = {};
      for (const k of filter.attributes) {
        if (k in rec.values) values[k] = rec.values[k]!;
      }
      return { entity: rec.entity, values };
    },
  };
}

runCheckConformance("ts engine", (schema, seed) =>
  createEngine({ schema, storage: seededStorage(seed) }),
);
