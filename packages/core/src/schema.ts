import type { DataTypeMap } from "./datatype";
import type { AnyEntity, AnyEntityRef } from "./entity";
import { SchemaError } from "./error";
import type { CompiledExpr } from "./expr/base";
import type { PolicySet } from "./policies";
import type { AnyRule } from "./rule";
import { symMeta } from "./symbols";

export interface Schema {
  version: 1;
  entities: Record<string, EntityIR>;
  rules: RuleIR[];
}

export interface EntityIR {
  name: string;
  attributes: Record<string, AttributeIR>;
  relations: Record<string, RelationIR>;
}

export interface AttributeIR {
  type: "string" | "number" | "boolean" | "date";
}

export interface RelationIR {
  name: string;
  targets: string[];
  lazy: boolean;
}

export interface RuleIR {
  mode: "allow" | "deny";
  actor: string;
  resource: string;
  actions: string[];
  condition: CompiledExpr;
  contextFields: Record<string, AttributeIR>;
}

export interface CompileSchemaInput {
  entities: AnyEntity[];
  policies: PolicySet;
}

export function compileSchema(input: CompileSchemaInput): Schema {
  const entities: Record<string, EntityIR> = {};

  for (const entity of input.entities) {
    const meta = entity[symMeta];
    if (entities[meta.name]) {
      throw new SchemaError(`duplicate entity name '${meta.name}'`);
    }
    entities[meta.name] = {
      name: meta.name,
      attributes: normalizeAttributes(meta.attributes),
      // relations filled in a second pass once every entity is registered,
      // so forward references (() => Foo) can validate against the full set.
      relations: {},
    };
  }

  for (const entity of input.entities) {
    const meta = entity[symMeta];
    const relations = meta.relations as Record<string, AnyEntityRef>;
    const ir = entities[meta.name]!;
    for (const [relationName, ref] of Object.entries(relations)) {
      ir.relations[relationName] = normalizeRelation(
        meta.name,
        relationName,
        ref,
        entities,
      );
    }
  }

  const rawRules = input.policies[symMeta].rules as Array<
    AnyRule & { dataDef?: DataTypeMap }
  >;
  const rules: RuleIR[] = rawRules.map((rule) => normalizeRule(rule, entities));

  return {
    version: 1,
    entities,
    rules,
  };
}

function normalizeAttributes(
  attrs: Record<string, { [symMeta]: { type: string } }>,
): Record<string, AttributeIR> {
  const out: Record<string, AttributeIR> = {};
  for (const [name, dt] of Object.entries(attrs)) {
    out[name] = { type: dt[symMeta].type as AttributeIR["type"] };
  }
  return out;
}

function normalizeRelation(
  entityName: string,
  relationName: string,
  ref: AnyEntityRef,
  entities: Record<string, EntityIR>,
): RelationIR {
  const lazy = typeof ref === "function";
  const items: AnyEntity[] = Array.isArray(ref)
    ? ref.map((item) => (typeof item === "function" ? item() : item))
    : [typeof ref === "function" ? ref() : ref];

  const targets: string[] = [];
  for (const item of items) {
    const targetName = item[symMeta].name;
    if (!entities[targetName]) {
      throw new SchemaError(
        `Entity '${entityName}' relation '${relationName}' points to '${targetName}' which is not in the schema`,
      );
    }
    targets.push(targetName);
  }

  return { name: relationName, targets, lazy };
}

function normalizeRule(
  rule: AnyRule & { dataDef?: DataTypeMap },
  entities: Record<string, EntityIR>,
): RuleIR {
  if (!entities[rule.actor]) {
    throw new SchemaError(
      `Rule references actor '${rule.actor}' which is not in the schema`,
    );
  }
  if (!entities[rule.resource]) {
    throw new SchemaError(
      `Rule references resource '${rule.resource}' which is not in the schema`,
    );
  }

  const actions = Array.isArray(rule.action) ? rule.action : [rule.action];
  if (actions.length === 0) {
    throw new SchemaError(
      `Rule '${rule.actor}' -> '${rule.resource}' has an empty action list`,
    );
  }

  const contextFields: Record<string, AttributeIR> = rule.dataDef
    ? normalizeAttributes(rule.dataDef)
    : {};

  return {
    mode: rule.mode,
    actor: rule.actor,
    resource: rule.resource,
    actions,
    condition: rule.condition,
    contextFields,
  };
}
