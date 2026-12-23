# Minotaur

Minotaur is an authorization framework for TypeScript. You describe your entities, the relations between them, and the policies that say who can do what, all in TypeScript. An engine then answers "can this actor do this action on this resource?" from stored relations, stored attributes and values passed with the request.

**This is a research preview.** Nothing is stable yet and APIs will change. It is not published to npm. Do not use it in production.

## Example

```ts
import { compileSchema, createEngine, entity, policies } from "@mntr/core";
import { MemoryStorage } from "@mntr/storage-memory";

const User = entity("user");
const Organization = entity("organization", {
  relations: { admin: User },
});
const Repository = entity("repository", {
  relations: { parent: Organization, owner: User },
});

const schema = compileSchema({
  entities: [User, Organization, Repository],
  policies: policies()
    // admins of the parent organization, or the repository's owner
    .allow(User, "edit", Repository, {
      if: (_, repo) => repo.parent.admin.or(repo.owner),
    })
    .allow(User, "delete", Repository, { if: (_, repo) => repo.owner }),
});

const alice = { type: "user", id: "alice" };
const bob = { type: "user", id: "bob" };
const acme = { type: "organization", id: "acme" };
const site = { type: "repository", id: "site" };

const storage = new MemoryStorage();
await storage.setSchema(schema);
await storage.writeTuples([
  { entity: acme, relation: "admin", subject: alice },
  { entity: site, relation: "parent", subject: acme },
  { entity: site, relation: "owner", subject: bob },
]);

const engine = createEngine({ schema, storage });
console.log("alice edit  ", await engine.check(alice, "edit", site));
console.log("alice delete", await engine.check(alice, "delete", site));
console.log("bob delete  ", await engine.check(bob, "delete", site));
```

Output:

```
alice edit   true
alice delete false
bob delete   true
```

Alice can edit the repository as an admin of its parent organization. To run this, save it as `examples/quickstart.ts` in a clone and run `bun examples/quickstart.ts` after `bun install`.

## What works today

- **Entities** with string, number, boolean, date and array attributes, and relations to one or more entity types, to the entity itself, or to the members of another relation (`Group.member`).
- **Policies** with `allow` and `deny`. A check is denied unless an `allow` rule passes, and a passing `deny` rule overrides every `allow`.
- **Missing information denies.** A condition on an attribute that was never set is unknown, neither true nor false. An unknown `allow` does not grant, an unknown `deny` does deny, and `not` of an unknown is still unknown.
- **Conditions** using relations (including nested groups and paths such as `repo.parent.admin`), `and`, `or` and `not`, comparisons, `in` for arrays, and values passed with the request.
- **`.can("action")`**, which makes one permission depend on another, on the same entity or a related one.
- **`fn.define`**, for reusable conditions. They are inlined when the policy is built.
- **`compileSchema`**, which turns entities and policies into a plain data structure and rejects unknown entities and undefined `.can` actions.
- **In-memory storage**, which validates writes against the schema and can read from recent snapshots.
- **Id checks**: `check()` and in-memory storage refuse ids that are blank, are not strings, or contain control characters or invalid Unicode.
- **`inspect`**, a command that lists a schema's entities, attributes and relations.

### Known gaps

- A condition cannot ask whether an attribute was ever set. If "never set" should mean "no", store `false`.
- Request values are not checked against their declared types, and one that is left out counts as unknown instead of raising an error.
- A `.can` that leads back to a check already in progress counts as false. A permission that depends on its own negation (`see` allowed if not `see`) therefore has no meaningful result and can be granted. The schema compiler does not reject such rules, and checking them can take very long when many entities link to each other.
- There is no limit on `.can` depth, and a check does not read from a single storage snapshot.
- A path can end in a relation (`repo.parent.admin`) but not in an attribute of a related entity (`repo.parent.suspended`). The engine throws an error.
- Date literals in conditions do not survive converting the compiled schema to JSON and back.
- Type checking with `tsc` reports errors in two of the Permify examples (`06` and `09`). Some entities that refer to themselves lose their types.
- The only storage is in memory. Nothing is saved to disk.

## Planned or only designed

None of this is implemented:

- Plugins that add values to conditions, such as feature flags, and `.use()` to combine policy sets.
- An explanation of why a check was allowed or denied.
- Consistency options on `check()`, and a depth limit for `.can`.
- Date operators such as `.hour()`, `.after()` and `.before()`, and arithmetic and text methods on attributes.
- Compiling policies to WebAssembly, with a Rust runtime. This is a long-term idea.

## Design notes

These describe the intended design, not the current state. Where they disagree with the code, the code is right.

- [Syntax](docs/design/syntax.md): how a model is written, and which parts are missing.
- [Check semantics](docs/design/check-semantics.md): what a check means.
- [Plugins and composition](docs/design/plugins.md): not implemented.

## Packages

| Package | What it is |
| --- | --- |
| [`@mntr/core`](packages/core) | Entities, policies, schema compiler, check engine, and the storage interface |
| [`@mntr/storage-memory`](packages/storage-memory) | In-memory storage |
| [`@mntr/cli`](packages/cli) | The `inspect` command |

## Running it from a clone

You need [Bun](https://bun.com). The tests and examples were last run with version 1.4.0.

```bash
git clone https://github.com/msanchezdev/minotaur.git
cd minotaur
bun install
bun test
```

Examples:

```bash
bun examples/check-engine.ts   # permission checks covering most features
bun examples/storage.ts        # writing, reading and snapshots

cd examples
bun ../packages/cli/src/cli.ts inspect
```

`examples/permify/` holds 11 larger models. They only define schemas, so running one prints nothing. `bun test` runs permission checks against three of them: banking, Mercury and Disney Plus.

## Reporting a security problem

Please don't open a public issue. Use GitHub's [private vulnerability reporting](https://github.com/msanchezdev/minotaur/security/advisories/new) (the repository's Security tab, then "Report a vulnerability").

## Credits and license

The models in `examples/permify/` are adapted from the example schemas in the [Permify](https://github.com/Permify/permify) [playground](https://play.permify.co), and quote or summarize the originals in comments. The original schemas are copyright Permify, Inc. and used under the Apache License 2.0; see [NOTICE](examples/permify/NOTICE) and [the license](examples/permify/LICENSE-APACHE-2.0).

Everything else is under the [MIT license](LICENSE), copyright (c) 2026 Manuel Sánchez.
