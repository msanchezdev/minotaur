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
  if (!rel || typeof rel !== "object") return "?";
  // Single-entity ref (resolved by entity()'s relation getter).
  if (symMeta in rel) return rel[symMeta].name;
  // EntityUnion: { as(branches) } — names are not preserved on the union
  // object; expose it as a union marker for now.
  if (typeof rel.as === "function") return "<union>";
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
      .filter((v): v is any => {
        if (v === null || typeof v !== "object" || !(symMeta in (v as object)))
          return false;
        const meta = (v as any)[symMeta];
        return (
          meta && typeof meta.name === "string" && meta.attributes != null
        );
      })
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
