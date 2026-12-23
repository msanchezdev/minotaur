# Minotaur — Authorization Syntax

This document is the reference for how an authorization model is written in
Minotaur. It describes the **authoring surface** (the TypeScript you write), not
the evaluation semantics — those live in `check-semantics.md`.

The model is built from two primitives:

- **`entity()`** — the *shape* of a thing: its attributes and its relations to
  other things. Entities hold no logic.
- **`policies()`** — *who can do what*: a flat list of `allow` rules, each a
  `(actor, action, resource, condition)`.

Reusable condition logic is factored into **`fn.define()`**.

```ts
import { entity, fn, policies, t } from "@mntr/core";

const User = entity("user");

const Account = entity("account", {
  attributes: { balance: t.number() },
  relations: { owner: User },
});

// A reusable predicate. Entities and values are both just params.
const checkBalance = fn.define({
  name: "check_balance",
  params: { account: Account, amount: t.number() },
  body: ({ account, amount }) =>
    account.balance.gte(amount).and(amount.lte(5000)),
});

export default policies()
  .allow(User, "create", Account)
  .allow(User, "withdraw", Account, {
    data: { amount: t.number() },
    if: (_, acc, { data }) =>
      checkBalance({ account: acc, amount: data.amount }).and(acc.owner),
  });
```

---

## 1. Data types

Attribute and parameter types come from `t`:

| Type        | Declaration         | Notes                          |
| ----------- | ------------------- | ------------------------------ |
| string      | `t.string()`        |                                |
| number      | `t.number()`        | covers Permify integer/double  |
| boolean     | `t.boolean()`       |                                |
| date        | `t.date()`          |                                |
| array       | `t.array(t.string())` | homogeneous list             |

---

## 2. Entities

```ts
const Organization = entity("organization", {
  attributes: {
    name: t.string(),
    suspended: t.boolean(),
  },
  relations: {
    admin: User,
    member: User,
  },
});
```

- `entity(name, { attributes?, relations? })` — both optional.
- The `name` is the identity used in storage tuples and the compiled schema.
- Entities are pure descriptors; they carry no permission logic.

### 2.1 Relations

A relation points at one or more other entities. There are four forms:

```ts
const Folder = entity("folder", {
  relations: {
    org: Organization,            // (a) simple — points at one entity
    parent: () => Folder,         // (b) lazy    — self / forward references
    owner: [User, Bot],           // (c) union   — polymorphic subject types
    reader: [User, Group.member], // (d) userset — "members of a group"
  },
});
```

- **(a) simple** — `org: Organization`.
- **(b) lazy** — `() => Folder`. Required for self-references and any entity
  defined later in the file.
- **(c) union (polymorphic)** — `[User, Bot]`. The subject may be any of the
  listed types. Polymorphic relations are **identity-only** in conditions:
  usable as a boolean (`folder.owner` — "is the actor the owner"), but there is
  no type discriminator for reading type-specific attributes off the subject.
  When you need that, use monomorphic relations (`user_owner: User` +
  `bot_owner: Bot`) or split the rule by actor type.
- **(d) userset** — `Group.member`. Not "a group", but *the subjects of a
  group's `member` relation*. This is Permify's `@group#member`. Userset targets
  may be mixed into a union: `[User, Group.member, Group.manager]`, and may be
  lazy for self-reference: `() => Group.direct_member`.

---

## 3. Policies

```ts
policies()
  .allow(User, "view", Document, { if: (_, doc) => doc.viewer })
  .allow(User, ["edit", "delete"], Document, { if: (_, doc) => doc.owner });
```

- `policies()` returns a builder; chain `.allow(...)` calls.
- `.allow(actor, action, resource, options?)`
  - **actor** — the entity performing the action. Its type is explicit and may
    differ per rule (e.g. an `Account` actor, not always `User`).
  - **action** — a string or array of strings.
  - **resource** — the entity being acted on.
  - **options** — `{ data?, if? }` (see below). Omitted entirely ⇒ an
    unconditional allow.

### 3.1 Options

```ts
.allow(User, "withdraw", Account, {
  data: { amount: t.number() },        // request-time context this rule reads
  if: (actor, resource, ctx) => /* BooleanExpr */,
})
```

- **`data`** declares the request context the condition may read, typed. Values
  are supplied at `check()` time and surfaced as `ctx.data`. Leaving one out is an
  error.
- **`if`** is the condition. Absent ⇒ always allowed for that `(actor, action,
  resource)`.

---

## 4. Conditions (the `if` callback)

Signature: `(actor, resource, ctx) => BooleanExpr`. The **actor is the implicit
subject** of every relation/permission reference in the body.

### 4.1 Relations — dotted access → boolean

A relation accessed on the resource reads as "**the actor matches this
relation**":

```ts
if: (_, doc) => doc.owner            // actor is doc's owner
if: (_, repo) => repo.parent.admin   // actor is an admin of repo's parent org
```

Relations chain (`repo.parent.admin` walks `parent`, then checks `admin`). A
relation reference is also traversable for attributes (`doc.owner.email`).

### 4.2 Permissions — `.can('action')` → boolean

To ask whether the actor holds another **action/permission** on a related
entity, use `.can`:

```ts
if: (_, doc)  => doc.manager.or(doc.org.can("admin"))   // org's `admin` permission
if: (_, post) => post.account.can("view")               // account's `view` action
```

> **Dotted vs `.can`** — a dotted segment is always a *relation* (a tuple
> lookup); `.can('x')` is always an *action/permission* (a recursive sub-check).
> The reader can tell which just by looking. Action names passed to `.can` are
> type-checked against the actions declared for the target entity.

### 4.3 Attributes → typed expressions

```ts
if: (_, acc) => acc.public                         // boolean attribute, used directly
if: (_, acc, { data }) => acc.balance.gte(data.amount)
if: (actor) => actor.trust_level.gte(3)            // actor attributes too
```

An attribute that was never set is *unknown*, and missing information denies:
`org.suspended.not()` doesn't grant until `suspended` is set to `false`, and a
`deny` on `org.suspended` applies until then. See `check-semantics.md` §7.

### 4.4 Operators

Boolean combinators (methods, or standalone for readability):

```ts
a.and(b)        a.or(b)        a.not()
and(a, b, c)    or(a, b, c)    not(a)            // import { and, or, not }
```

Comparisons (produce a boolean):

```ts
.eq(x)   .neq(x)
.gt(x)   .gte(x)   .lt(x)   .lte(x)
.after(d)   .before(d)   .hour()                 // dates
.in(arr)                                         // membership in an array
```

Common patterns:

```ts
// Exclusion  (Permify `member not agent`)
member.and(agent.not())

// Public-or-related
acc.owner.or(acc.follower).or(acc.public)
```

---

## 5. Reusable functions — `fn.define`

Factor shared condition logic into named, parameterized predicates.

```ts
const withinApprovalLimit = fn.define({
  name: "within_approval_limit",
  params: { request: ApprovalRequest, max_amount: t.number() },
  body: ({ request, max_amount }) => request.amount.lte(max_amount),
});

const duringBusinessHours = fn.define({
  name: "during_business_hours",
  params: { current_time: t.date() },
  body: ({ current_time }) =>
    current_time.hour().gte(9).and(current_time.hour().lt(17)),
});
```

- **`params`** is the function's entire interface — entities and values alike.
  A function never reaches into ambient context; everything it needs is a param.
  This keeps it a pure, independently-testable function of its inputs.
- **`body`** receives a single destructured params object and returns a
  `BooleanExpr`.
- **Call** with a single object mapping param names to values:

```ts
if: (_, acc, { data }) =>
  checkBalance({ account: acc, amount: data.amount }).and(acc.owner)
```

---

## 6. Conventions

- **Logic lives in `policies()`, not on entities.** Entities are pure shape.
- **Dotted = relation, `.can()` = permission.** Always.
- **Composable permissions are ordinary policies.** A permission that only
  exists to be referenced elsewhere (e.g. Mercury's `approval`) is just another
  `.allow(...)` entry, reached via `.can('approval')`.
- **Actor type is explicit per rule** and is type-checked against the relations
  the condition uses.
- **Action strings are type-checked** against the actions a resource declares,
  for autocomplete and typo-safety.

---

## 7. Implementation status

This document describes the **target** authoring API. These parts are **not
implemented** in `@mntr/core`:

- date operators (`.hour()`, `.after()`, `.before()`); use the comparisons
  (`.gt()`, `.lt()`, ...) instead
- reading an attribute through a relation (`doc.owner.email`): it can be written,
  but `check()` throws
- type-checking action names: `.can('action')` accepts any string, and an action
  no rule defines is rejected by `compileSchema()` instead

Everything else described here works. `.deny(...)` takes the same arguments as
`.allow(...)` and also works; see `check-semantics.md` for how the two combine.

---

## Worked examples

The `examples/permify/` directory translates Permify's published scenarios into
this syntax — start with `01-organizations-hierarchies` (relations + traversal),
`06-google-docs-simplified` (usersets + cross-entity `.can`), and `09-mercury`
(`fn.define` + composable permissions).
