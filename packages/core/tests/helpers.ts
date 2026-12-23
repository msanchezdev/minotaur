import type { EngineStorage } from "../src/check";
import type { AttributeRecord, Tuple } from "../src/storage";

/** Read-only storage over fixed tuples and attributes, compared field by field. */
export function tupleStorage(
  tuples: Tuple[],
  attributes: AttributeRecord[] = [],
): EngineStorage {
  return {
    async readTuples({ entity, relation }) {
      return tuples.filter(
        (tp) =>
          tp.entity.type === entity?.type &&
          tp.entity.id === entity?.id &&
          tp.relation === relation,
      );
    },
    async readAttributes({ entity }) {
      return (
        attributes.find(
          (a) => a.entity.type === entity.type && a.entity.id === entity.id,
        ) ?? null
      );
    },
  };
}
