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

// Describes a relation's declared target(s) from its raw ref in entity meta:
// direct entities by name, single-hop usersets as `entity#relation`, unions
// joined with " | ".
function describeRelationTarget(
  ref: any,
  symMeta: symbol,
  symRelation: symbol,
): string {
  const items = Array.isArray(ref) ? ref : [ref];
  const names = items.map((item) => {
    const resolved = typeof item === "function" ? item() : item;
    if (resolved && typeof resolved === "object") {
      if (symRelation in resolved) {
        const us = resolved[symRelation];
        return `${us.entity[symMeta].name}#${us.relation}`;
      }
      if (symMeta in resolved) return resolved[symMeta].name;
    }
    return "?";
  });
  return names.length ? names.join(" | ") : "?";
}

export async function loadSchema(): Promise<LoadedSchema> {
  const config = await loadConfig();
  const entrypoint = `file://${config.entry}`;
  const jiti = createJiti(entrypoint);

  const exported = (await jiti.import(entrypoint)) as Record<string, unknown>;
  const { symMeta, symRelation } = await jiti.import<{
    symMeta: symbol;
    symRelation: symbol;
  }>("@mntr/core/symbols");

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
          relations: Record<string, any>;
        };

        const attributes: SchemaAttribute[] = Object.entries(
          meta.attributes,
        ).map(([name, dt]: [string, any]) => ({
          name,
          type: dt[symMeta].type,
        }));

        const relations: SchemaRelation[] = Object.entries(
          meta.relations ?? {},
        ).map(([name, ref]) => ({
          name,
          target: describeRelationTarget(ref, symMeta, symRelation),
        }));

        return { name: meta.name, attributes, relations };
      }),
  };
}
