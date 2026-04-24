import { createJiti } from "jiti";
import { loadConfig } from "./config";

export interface SchemaAttribute {
  name: string;
  type: string;
}

export interface SchemaRelation {
  name: string;
  target: string;
}

export interface SchemaEntity {
  name: string;
  attributes: SchemaAttribute[];
  relations: SchemaRelation[];
}

export interface LoadedSchema {
  entrypoint: string;
  entities: SchemaEntity[];
}

function resolveRelationTarget(rel: any, symMeta: symbol): string {
  const to = rel?.to;
  if (!to) return "?";
  if (symMeta in to) return to[symMeta].name;
  // Traversal: `to` is itself a relation object — recurse building the path
  if (to.type === "relation")
    return `${resolveRelationTarget(to, symMeta)}.${to.as}`;
  return "?";
}

export async function loadSchema(): Promise<LoadedSchema> {
  const config = await loadConfig();
  const entrypoint = `file://${config.entry}`;
  const jiti = createJiti(entrypoint);

  const exported = (await jiti.import(entrypoint)) as Record<string, unknown>;
  const { symMeta } = await jiti.import<{ symMeta: symbol }>(
    "@mntr/core/symbols",
  );

  return {
    entrypoint,
    entities: Object.values(exported)
      .filter(
        (v): v is any =>
          v !== null && typeof v === "object" && symMeta in (v as object),
      )
      .map((entity: any) => {
        const meta = entity[symMeta] as {
          name: string;
          attributes: Record<string, any>;
        };

        const attributes: SchemaAttribute[] = Object.entries(
          meta.attributes,
        ).map(([name, dt]: [string, any]) => ({
          name,
          type: dt[symMeta].type,
        }));

        const relations: SchemaRelation[] = Object.keys(entity).map((key) => ({
          name: key,
          target: resolveRelationTarget(entity[key], symMeta),
        }));

        return { name: meta.name, attributes, relations };
      }),
  };
}
