# Minotaur — Check Semantics

**Status: first draft for review.** This defines what `check()` *means* — the
contract the evaluation engine implements. It is the executable definition the
conformance corpus (the `examples/permify/*` scenarios) is tested against.
Companion to `syntax.md` (the authoring surface) and the Schema IR in
`packages/core/src/schema.ts`.

Decisions that are genuinely open are tagged **[DECISION]** and collected at the
end. Everything else is proposed as settled unless you object.

---

## 0. The contract

```ts
check(
  actor:    EntityRef,                 // { type, id } — concrete
  action:   string,
  resource: EntityRef,                 // { type, id } — concrete
  context?: Record<string, AttributeValue>,
  opts?:    ConsistencyOptions,        // flows to storage reads (§8)
): Promise<boolean>
```

- **Default deny.** The result is `false` unless an `allow` rule grants it (§2).
- **Deterministic** given a fixed storage snapshot and *resolved* `context`.
  Context may include plugin-provided values resolved at check time (§10), so
  determinism is relative to those resolved values.
- `context` supplies the `data` fields declared on matched rules (§3.3). Concrete
  `actor`/`resource` ids are how the engine reads attributes and tuples.

---

## 1. Evaluation environment

A single `check()` evaluates against an immutable environment:

```
env = {
  actor:    EntityRef,
  resource: EntityRef,
  context:  Record<string, AttributeValue>,
  schema:   Schema,        // entities + rules IR
  storage:  Storage,       // tuple + attribute reads, at a fixed snapshot
  memo:     Map,           // sub-check cache for this check() (§5)
  stack:    Set,           // in-progress (actor, action, object) for cycle break (§5)
}
```

Storage reads are taken at one snapshot for the whole check, so a check never
sees a mid-write state.

---

## 2. Rule resolution & combination

Given `(actor.type, action, resource.type)`:

1. **Candidates** = every rule in `schema.rules` where `rule.actor == actor.type`
   **and** `action ∈ rule.actions` **and** `rule.resource == resource.type`.
2. Evaluate each candidate's `condition` (§3) in `env`.
3. Combine:

```
allowed  =  (∃ allow rule whose condition is true)
         ∧ ¬(∃ deny  rule whose condition is true or unknown)
```

A condition is *unknown* when it depends on information that is missing (§7).

- Multiple `allow`s for the same triple compose as **OR** (any pass grants).
- **Deny overrides:** a passing `deny` revokes, regardless of allows. This is the
  home for cross-cutting rules ("deny if the org is suspended") that we don't
  want every allow to remember.

> **[DECIDED — deny/precedence] deny-overrides** (above): permissive union of
> allows, any matching deny wins, and so does a
> deny that can't be ruled out.

---

## 3. Condition evaluation (IR walk)

A rule's `condition` is a `CompiledExpr` tree (`packages/core/src/expr`). The
engine walks it, producing a typed value. Existing nodes:

- **`literal`** → its value.
- **`field` { on: actor|resource|context, path }** → resolve `path` against the
  schema (§3.2).
- **comparisons** `eq | neq | gt | gte | lt | lte` → evaluate both sides to
  comparable values; `eq`/`neq` use value equality (dates by timestamp).
- **boolean** `and | or | not` → short-circuit; `and`/`or` stop as soon as the
  result is determined (avoids needless tuple reads).

### 3.1 IR extensions this requires

The current IR cannot yet express the model in `syntax.md`. The engine operates
on an IR extended with:

- **`check` { action, target: <field path> }** — the `.can('action')` form (§5).
- **userset-aware `field`** — a `path` segment may be a *relation*, not an
  attribute (§4). Compilation should tag each segment as attribute|relation so
  the evaluator doesn't re-derive it from the schema on every node.
- **array literals + `in`**, **date component ops** (`hour`, `after`, `before`) —
  per `syntax.md`.
- **No `fn` node** — function calls are inlined at compile time (§6).

### 3.2 Resolving a `field` path

Walk `path` left to right from the `on` root (`actor`, `resource`, or
`context`), consulting the schema at each segment:

- **attribute segment** (terminal) → read the value: `storage.readAttributes`
  for actor/resource, or `context[name]` for context. Produces a typed value.
- **relation segment** → a relationship predicate / traversal (§4). Produces a
  boolean (if terminal) or a set of objects to continue from (if intermediate).

A bare relation field used as a boolean (`resource.member`) is a membership
predicate (§4). An attribute field used as a boolean (`resource.suspended`) is
just its boolean value, or unknown if it was never set (§7).

### 3.3 Context

`context[name]` is read for `field { on: context }`. A field declared in a
rule's `data` but absent from the call's `context` is a **caller error** (§7).

---

## 4. Relationship predicates

The core ReBAC primitive: **"is `subject` a member of `(object, relation)`?"**

```
member(object, relation, subject):
  1. DIRECT  — a tuple (object, relation, subject) exists.                → true
  2. USERSET — for each userset target `T#R` of `relation` in the schema,
               for each tuple (object, relation, T:x#R):
                 if member(T:x, R, subject) → true
  3. otherwise → false
```

Step 2 is **userset expansion** — `@group#member` means "everyone who is a
member of that group." It recurses through `member()` (with cycle protection,
§5). This is why `RelationIR.usersets` exists.

### 4.1 Relation field as a predicate

`resource.member` (member is a relation) ⇒ `member(resource, "member", actor)`.
The **actor is the implicit subject**.

### 4.2 Dotted traversal (tuple-to-userset)

`resource.parent.admin` — intermediate relations resolve to objects, the
terminal relation is the membership test:

```
∃ p ∈ objects(resource, "parent") :  member(p, "admin", actor)
```

`objects(object, relation)` = the entity-typed subjects of `(object, relation)`
tuples (the parents). Traversal is **existential** along the path. (This is the
only place multi-hop lives — relation *targets* stay single-hop, per syntax.md.)

### 4.3 Storage extension required

Userset subjects (`group:eng#member`) are not representable in today's `Tuple`,
whose `subject` is `{ type, id }`. The tuple subject must gain an optional
relation:

```ts
interface Tuple {
  entity:   EntityRef;
  relation: string;
  subject:  EntityRef & { relation?: string };   // ← userset subject
}
```

`RelationIR.usersets` already validates these on write; this lets them be
stored. Storage adapters and the conformance suite extend accordingly.

---

## 5. `.can(action, target)` — recursive sub-checks

`acc.owner.can("approval")` =

```
∃ o ∈ objects(acc, "owner") :  check(actor, "approval", o)   // recursive
```

Resolve the target object(s) by traversal (§4.2), then recursively `check` the
named action on each. True if any succeeds. A sub-check can also be unknown
(§7).

- **Cycle break.** Before a sub-check, add `(actor, action, object)` to
  `env.stack`; if it's already present, the sub-check returns `false` (the cycle
  contributes nothing) instead of recursing. Pop on return.
- **Memoization.** Cache `(actor, action, object) → result` in `env.memo` for
  the duration of the top-level check (Notion's `comment→block→database→
  workspace` chain re-hits the same nodes). A result that counted an in-progress
  check as `false` is provisional: it is never cached as final while that check
  is open.
- **Depth bound.** A configurable max recursion depth; exceeding it is an error
  (fail-closed), not a silent `false`.

> **[DECIDED — recursion policy]** cycle → `false`, memoize within a check,
> configurable depth cap that errors on exceed. (Least-fixed-point remains a
> later option if a self-referential relation ever needs true recursion.)

---

## 6. Functions (`fn.define`)

Functions are **inlined at policy-compile time**, not evaluated at check time.
When a condition calls `checkBalance({ account: acc, amount: data.amount })`, the
compiler substitutes the function body with its params bound to the provided
expressions, yielding one expanded condition IR. The engine never sees a function.

- Sound because functions are **pure** (no ambient context; §syntax.md).
- Functions may **not** be recursive or mutually recursive (would not terminate
  at inline time) — compile-time error.

> **[DECIDED — fn inlining]** Inline at compile time **for now** (no runtime
> `call` node, no recursion). Real runtime functions remain an option to explore
> later — inlining doesn't preclude it.

---

## 7. Error & edge semantics

- **Missing attribute** (entity has no record, or the field is unset): a
  condition that needs it is **unknown** (§7.1). **[DECIDED]** Missing
  information denies, under `deny` and `not` too, rather than failing the call.
  To be surfaced via a debug/explain channel so it isn't silent.
- **Missing context field** declared in `data`: **error**
  (`MissingRequestValueError`). The caller declared it and must supply it;
  defaulting it silently would be a footgun. All the rules for an action are
  looked at before any is evaluated, so the error doesn't depend on which
  condition would have decided. Rules reached through `.can` are looked at when
  they are reached.
- **Unknown action / dangling `.can` target**: caught at `compileSchema` (action
  references are validated then), so it can't reach the engine.
- **Short-circuit & determinism** as in §2/§3.

### 7.1 Unknown

A condition is true, false or unknown. What makes one unknown:

| Condition | Unknown when |
| --- | --- |
| a boolean attribute | it is missing |
| `eq neq gt gte lt lte` | either side is missing or unknown |
| `value.in(list)` | the value or the list is missing |
| `a.and(b)` | one is unknown and neither is false |
| `a.or(b)` | one is unknown and neither is true |
| `a.not()` | `a` is unknown |
| `target.can(action)` | no target's sub-check is true and at least one is unknown |

- **A sub-check** `(actor, action, object)` is `allows ∧ ¬denies`, where `allows`
  and `denies` are the `or` of the conditions of its rules. So "deny if
  suspended", with `suspended` never set, leaves the sub-check unknown, and
  `not` of that sub-check doesn't grant either.
- **`check()`** returns `true` only when the result is true. An unknown is
  `false`.
- **Relations are never unknown.** A tuple that isn't stored is a relation that
  is known not to hold; a path or `.can` that reaches nobody is false.
- **Cycles** (§5): a check already in progress is false, not unknown.
- `a.or(a.not())` is unknown when `a` is. Conditions are not simplified.

---

## 8. Consistency (deferred)

`check()` takes `ConsistencyOptions` that flow to storage reads (the `Zookie`
machinery already in `storage.ts`). The whole check reads at one snapshot. Exact
staleness/zookie semantics are out of scope for this draft and will be specified
with the first distributed adapter; the in-memory engine reads fully-consistent.

---

## 9. Conformance corpus

The spec is made executable as `(schema, tuples, attributes, check, expected)`
cases, mirroring the storage conformance suite. Sources:

- the 11 `examples/permify/*` scenarios (once the primitives they use land), and
- hand-written edge cases for each section above (deny-overrides, userset
  expansion, dotted traversal, `.can` recursion + cycle, absent attributes).

Canonical examples to encode first:

- **Org hierarchy** (01): `member(repo.parent, "admin", actor)` via traversal.
- **Userset** (03/06): `viewer` reached through `@role#assignee` / `@group#member`.
- **Recursion** (06/09): `acc.owner.can("approval")`, `doc.org.can("admin")`.
- **Deep `.can` + memo** (08): `comment.read → block → database → workspace`.
- **ABAC + context** (05/11): `check_balance`, `check_age` with `data`.

---

## Decisions (resolved)

1. **Deny/precedence** — deny-overrides.
2. **`.can` recursion** — cycle→`false` + memoize + depth cap.
3. **`fn`** — inline at compile time *for now* (runtime functions a later option).
4. **Missing attribute** — unknown, which denies; surfaced via explain.
5. **IR extensions** confirmed (§3.1) — incl. a `check` node (without it you
   can't reference other actions).
6. **Storage tuple-subject extension** confirmed (§4.3) — `subject.relation?`.

---

## 10. Newly surfaced — needs design

Raised after the first draft; these materially extend the model and aren't fully
specified yet.

### 10.1 Attributes are a value algebra (not just operands)

Attribute access supports **methods**, not only comparisons:
`account.balance.plus(20).gt(100)`, `account.name.isalpha()`. So:

- The IR needs **value-operation nodes** (arithmetic, string/date predicates),
  evaluated server-side over the IR; §3 is broader than compare + boolean.
- The full method catalog per type (string/number/date/array) belongs in
  `syntax.md`.

### 10.2 Context includes plugin-injected namespaces

Beyond declared `data`, `ctx` exposes **plugin values** resolved at check time —
e.g. `ctx.posthog.flagEnabled('membership')`, `ctx.launchDarkly...`, `dotenv`.
Implications:

- The call is **parameterized at the site** (`flagEnabled('membership')`), so it
  can't be pre-resolved. The engine invokes plugin resolvers **lazily during the
  walk** → condition evaluation is **async** (`check()` is already a `Promise`),
  with plugin results **memoized per check** and respecting short-circuit.
- This is why determinism is "given *resolved* context" (§0).
- `fn` bodies stay pure (no `ctx`); plugin/ctx values are read in the policy
  `if` and threaded into functions as params — consistent with §6.

### 10.3 Plugins + composition via `.use()`

```ts
policies()
  .use(dotenv('development'))      // plugin — root-level, init once
  .use(launchDarkly())             // plugin — contributes a typed ctx namespace
  .use(organizationPolicies)       // policy bundle — merges its rules in
  .use(folderPolicies)
```

`.use()` does double duty: register **plugins** (init-once at the root; provide
typed `ctx` namespaces + per-check resolvers) and compose **policy bundles**
(a `policies()` set merged into the parent; bundles inherit the root's plugins
and context). `compileSchema` already collects rules across the whole tree.

This is a third pillar alongside entities and policies and likely deserves its
own **`docs/design/plugins.md`** (plugin contract, lifecycle, ctx typing, and
`.use()` composition/discrimination semantics) before the engine is built —
because async plugin resolution shapes the evaluator's core.
