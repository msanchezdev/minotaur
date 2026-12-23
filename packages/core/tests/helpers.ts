import type { EngineStorage } from "../src/check";
import type { Tuple } from "../src/storage";

/** Read-only storage over a fixed list of tuples, compared field by field. */
export function tupleStorage(tuples: Tuple[]): EngineStorage {
  return {
    async readTuples({ entity, relation }) {
      return tuples.filter(
        (tp) =>
          tp.entity.type === entity?.type &&
          tp.entity.id === entity?.id &&
          tp.relation === relation,
      );
    },
    async readAttributes() {
      return null;
    },
  };
}
