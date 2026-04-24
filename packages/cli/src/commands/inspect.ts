import { defineCommand } from "citty";
import { loadSchema } from "../utils/schema";
import { s } from "../utils/styles";
import { run as runEntity } from "./inspect-entity";

export default defineCommand({
  meta: { name: "inspect", description: "Inspect your current schema" },
  args: {
    entity: {
      type: "positional",
      description: "Entity name to inspect in detail",
      required: false,
    },
    expand: {
      type: "boolean",
      alias: "e",
      description: "Show full details for every entity",
      default: false,
    },
  },
  async run({ args, rawArgs }) {
    const entityNames = rawArgs.filter((a) => !a.startsWith("-"));
    if (entityNames.length > 0) {
      for (const name of entityNames) await runEntity(name);
      return;
    }

    const { entrypoint, entities } = await loadSchema();
    if (!entities.length) {
      console.log('No entities found. Did you forget to export them?');
      console.log(`Current entrypoint being used: ${entrypoint.replace(/^file:\/\//, '')}`)
      process.exit(0);
    }


    const nameWidth = Math.max(...entities.map((e) => e.name.length));
    console.log(`entities ${s.dim(`(${entities.length})`)}`);
    for (const entity of entities) {
      if (args.expand) {
        await runEntity(entity.name, "  ");
        continue;
      }

      const parts: string[] = [];
      if (entity.attributes.length > 0)
        parts.push(
          `${s.attrCount(String(entity.attributes.length))} ${s.dim(entity.attributes.length === 1 ? "attribute" : "attributes")}`,
        );
      if (entity.relations.length > 0)
        parts.push(
          `${s.relCount(String(entity.relations.length))} ${s.dim(entity.relations.length === 1 ? "relation" : "relations")}`,
        );
      if (parts.length === 0) parts.push(s.dim("no attributes"));

      console.log(
        `  ${s.name(entity.name.padEnd(nameWidth))}    ${parts.join(s.dim(" · "))}`,
      );
    }

    console.log("");
    console.log(s.dim("run `mntr inspect <entity>` to see details"));
    console.log("");
  },
});
