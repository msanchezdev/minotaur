# Minotaur — Plugins & Composition

**Status: agreed design, not yet implemented.** Defines how `policies()`
instances compose, how plugins inject context, and how that survives in the
serializable schema. Companion to `syntax.md` (authoring) and
`check-semantics.md` (evaluation). Modeled on Elysia's plugin system.

---

## 1. Everything is a `policies()` instance

There is **no plugin/bundle distinction**. A "plugin" and a feature "bundle" are
both just `policies()` instances; they differ only in what they mostly
contribute — context (a plugin) or rules (a bundle), often both.

`.use(x)` merges everything `x` carries into the parent — rules, context
namespaces, and resolvers — accumulating types as it goes (Elysia-style).

```ts
export default policies()
  .use(dotenv("development"))   // plugin: contributes ctx.env
  .use(launchDarkly())          // plugin: contributes ctx.ld
  .use(organizationPolicies)    // bundle: contributes rules
  .use(folderPolicies)
  .use(documentPolicies);
```

---

## 2. Composition (`.use`)

Merging an instance `x` into a parent:

- **Rules** concatenate. Order doesn't matter — deny-overrides
  (`check-semantics.md` §2) makes the rule set order-independent.
- **Context namespaces** accumulate into the parent's `ctx` type (§3).
- **Resolvers** register with the runtime (§4).
- **Dedup by name.** `policies({ name: "ld" })` used many times is merged once.

```ts
const launchDarkly = () => policies({ name: "ld" }).provide("ld", { /* … */ });
```

---

## 3. Contributing context: `.provide`

The purpose-built primitive (chosen over bending Elysia's `.decorate`/`.derive`,
because our context methods build *expressions*, not values). It declares a
namespace whose methods are typed and backed by a runtime resolver:

```ts
const launchDarkly = () =>
  policies({ name: "ld" }).provide("ld", {
    flagEnabled: {
      args: [t.string()],          // call signature → typed authoring face
      returns: t.boolean(),        // expression type produced
      resolve: (ctx, flag) =>      // runtime face (host-side, may do I/O)
        ldClient.variation(flag, ctx.actor.id, false),
    },
  });
```

In a condition, `ctx.ld.flagEnabled("doc-preview")` is a typed `BooleanExpr`:

```ts
.allow(User, "view", Document, {
  if: (_, doc, ctx) => doc.viewer.or(ctx.ld.flagEnabled("doc-preview")),
})
```

`returns` can be any datatype (`t.string()`, `t.number()`, …), so a provided
method can feed comparisons too: `ctx.env.get("REGION").eq("eu")`.

### Typing

`policies()` carries an accumulating context type, `PolicySet<Rules, Ctx>`.
`.provide("ld", M)` adds `{ ld: <methods of M> }` to `Ctx`; `.use(plugin)` unions
the plugin's `Ctx` in. The `if` callback's `ctx` is the fully-merged type, so
`ctx.ld.flagEnabled` autocompletes and type-checks end to end.

`ctx` always also carries `ctx.data` — the per-rule declared request context
(`syntax.md`). Plugins add sibling namespaces next to `data`.

---

## 4. The two faces (and why the schema stays portable)

A provided method has two faces, and the split is the crux of the design:

1. **Authoring (compile time)** → builds an IR node:
   `{ type: "pluginCall", plugin: "ld", method: "flagEnabled", args: [<expr>...], returns: "boolean" }`.
   Pure data — serializable.
2. **Runtime (check time)** → the `resolve` function, registered with the engine.
   Host-side, async-capable, does the actual I/O.

**Only the IR travels in the schema.** Resolvers never enter it. Wherever the
compiled schema runs, the runtime re-registers the plugins by name and supplies
the resolvers. This is what keeps the "schema is portable data" thesis intact —
and it's exactly the shape the future two-runtime / WASM model wants (§8).

---

## 5. Evaluation (runtime)

Resolution is **lazy and async**, driven by the engine as it walks the IR:

- When evaluation reaches a `pluginCall`, the engine evaluates its `args`, then
  `await`s the registered resolver with `(ctx, ...argValues)`.
- **Memoized per check** — `(plugin, method, args)` resolves at most once per
  `check()`.
- **Short-circuits** — an `or` already true never calls the flag; an `and`
  already false never does.
- **Fail-closed** — a resolver that throws or returns absent makes the call
  evaluate to its type's "absent" (→ unknown for booleans), surfaced via explain,
  never a crash (`check-semantics.md` §7).
- Args may be literals *or* expressions (`flagEnabled(ctx.data.tier)`), which is
  why resolution is lazy rather than batch-prefetched. (Batch is a later
  optimization — `check-semantics.md` fork #2.)

The resolver's `ctx` is the check context: `{ actor, resource, data }`.

### Engine wiring (dependency injection)

```ts
const engine = createEngine({
  schema,                       // serializable IR (from compileSchema)
  storage,                      // Storage interface (tuples + attributes)
  plugins: [launchDarkly()],    // supplies the resolvers
});

await engine.check(actor, "view", document, context);
```

The engine is plain async: it `await`s `storage` reads and plugin resolvers as
it traverses. No effect system, no coroutines — that machinery is only relevant
to a future WASM core (§8) and is explicitly out of scope now.

---

## 6. Lifecycle

- A plugin **factory runs once** (`launchDarkly()` creates the client); the
  resolvers close over it. Combined with **name dedup**, the client is created
  once even if the plugin is `.use`d across many bundles.
- If a plugin needs explicit async setup (open a connection, warm a cache),
  it may expose an `init()` the runtime awaits once before serving checks.
  *(Optional; specify when first needed.)*

---

## 7. Collisions & validation

- **Same-name plugin** → deduplicated (loaded once).
- **Two different plugins claiming the same namespace** → compile-time error.
- **Method calls** are validated at `compileSchema`: the `(plugin, method)` must
  exist and arg types must match the declared signature — so a typo or bad arg
  is caught at compile time, not at check time.

---

## 8. Forward-compat: two runtimes / WASM (deferred)

The north star: the compiled policies/plugins become a **WASM artifact**, loaded
by either a **TS** or a **Rust** runtime, each providing its own I/O. Nothing
here needs building now, and nothing we're doing blocks it — because:

- the **IR is serializable data** (the thing that compiles to WASM), and
- **resolvers + storage are runtime-provided** (the host's job, in either
  runtime). `pluginCall` nodes carry only `plugin/method/args`; the loading
  runtime binds them to implementations.

So "portable logic + runtime supplies I/O" is already the architecture; the WASM
boundary is just where that split is drawn later.

---

## 9. Open / deferred

- **Entities under composition** — rules reference entity objects; whether a
  bundle auto-contributes its referenced entities to `compileSchema`'s entity
  set, or entities stay passed explicitly, is undecided. Lean: derive the entity
  set transitively from the merged rules.
- **Batch resolution** — parallel prefetch of a traversal frontier (later).
- **Scoping/encapsulation** — Elysia's local/scoped/global; skipped for v1
  (context is global to descendants).
- **Async `init()` hook** — specify when a plugin first needs it.
- **Runtime functions** — if `fn` becomes runtime (not inlined), it likely
  shares the resolver path (`check-semantics.md` §6).

---

## Status

Agreed design. Implementation depends on the TS engine (next). The IR addition
(`pluginCall` node + `compileSchema` validation) lands with the engine slice that
introduces plugin evaluation.
