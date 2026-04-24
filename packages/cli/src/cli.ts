#!/usr/bin/env bun
import { defineCommand, runMain } from "citty";

const main = defineCommand({
  meta: { name: "mntr", version: "0.1.0", description: "Minotaur CLI" },
  subCommands: {
    inspect: () => import("./commands/inspect").then((m) => m.default),
  },
});

runMain(main);
