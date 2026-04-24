import { defineCommand } from "citty";
import { loadSchema } from "../utils/schema";
import { s } from "../utils/styles";

export async function run(entityName: string, indent = "") {
  const { entities } = await loadSchema();
  const entity = entities.find((e) => e.name === entityName);

  if (!entity) {
    const names = entities.map((e) => e.name).join(", ");
    console.error(`${s.error("error:")} entity "${entityName}" not found`);
    console.error(`${s.dim("available:")} ${names}`);
    process.exit(1);
  }

  const p = (line: string) => console.log(`${indent}${line}`);

  p(`${s.section("entity")} ${s.heading(entity.name)}`);

  const pad = Math.max(
    ...entity.attributes.map((a) => a.name.length),
    ...entity.relations.map((r) => r.name.length),
  );
  if (entity.attributes.length > 0) {
    p(`  ${s.section("attributes")}`);
    for (const attr of entity.attributes) {
      p(`    ${s.name(attr.name.padEnd(pad))}    ${s.dim(attr.type)}`);
    }
    p("");
  }

  if (entity.relations.length > 0) {
    p(`  ${s.section("relations")}`);
    for (const rel of entity.relations) {
      p(
        `    ${s.name(rel.name.padEnd(pad))}   ${s.dim("→")} ${s.dim(rel.target)}`,
      );
    }
    p("");
  }

  if (entity.attributes.length === 0 && entity.relations.length === 0) {
    p(s.dim("(no attributes or relations)"));
    p("");
  }
}

export default defineCommand({
  meta: { name: "inspect-entity", description: "Inspect a specific entity" },
  args: {
    entity: { type: "positional", description: "Entity name", required: true },
  },
  async run({ args }) {
    await run(args.entity);
  },
});
