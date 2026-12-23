# @mntr/cli

Command line tool for [Minotaur](../../README.md). It has one command,
`inspect`, which lists the entities a schema file exports, with their
attributes and relations. It doesn't show policies or run checks.

It isn't published. The bundle that `bun run build` makes runs with Bun, but not
with Node yet. Run it from source, from the directory that holds
`minotaur.config.ts`:

```bash
cd examples
bun ../packages/cli/src/cli.ts inspect
bun ../packages/cli/src/cli.ts inspect organization
```

`entry` in `minotaur.config.ts` names the schema file. It is resolved from the
current directory.
