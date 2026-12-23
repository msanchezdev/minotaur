import type { CompiledExpr, CompiledFieldExpr } from "./expr/base";
import { assertValidId, encodeKey } from "./id";
import type { Schema } from "./schema";
import type { AttributeValue, EntityRef, Storage } from "./storage";

/**
 * The engine only ever reads, so it depends on the narrowest slice of `Storage`
 * it needs. (Writes are the caller's concern.)
 */
export type EngineStorage = Pick<Storage, "readTuples" | "readAttributes">;

export interface CheckEngine {
  check(
    actor: EntityRef,
    action: string,
    resource: EntityRef,
    context?: Record<string, AttributeValue>,
  ): Promise<boolean>;
}

export interface CreateEngineOptions {
  schema: Schema;
  storage: EngineStorage;
}

/** Missing attribute/context value — fails closed (see check-semantics.md §7). */
const ABSENT = Symbol("absent");
type Value = AttributeValue | boolean | typeof ABSENT;

interface Env {
  actor: EntityRef;
  resource: EntityRef;
  context: Record<string, AttributeValue>;
  schema: Schema;
  storage: EngineStorage;
  // Shared across the whole check() tree (constant by reference through recursion).
  memo: Map<string, MemoEntry>;
  /**
   * Sub-checks found false while an outer one was open, with the depth of the
   * outermost one they rely on. Usable until a sub-check around them is granted.
   */
  refuted: Map<string, number>;
  /** Sub-checks in progress, with their depth. */
  stack: Map<string, number>;
  /** What the sub-check being evaluated has relied on so far. */
  trace: Trace;
}

/**
 * A sub-check that is already in progress counts as false (check-semantics §5),
 * so a result can depend on which sub-checks were in progress around it. The
 * trace records that dependency, so a result is only reused where evaluating it
 * again would give the same answer.
 */
interface Trace {
  /** Depth of the outermost in-progress sub-check that was counted as false. */
  cutAt: number;
  /** Sub-checks this result relies on that take part in a cycle. */
  cyclic: Set<string>;
  /** A `not` or a deny depended on a cycle, so more falses could mean true. */
  negated: boolean;
  /** Keys added to `Env.refuted` below this sub-check. */
  refuted: string[];
}

interface MemoEntry {
  value: boolean;
  /** Not reusable while any of these is in progress. */
  cyclic: Set<string>;
  negated: boolean;
}

const NO_KEYS: Set<string> = new Set();

function newTrace(): Trace {
  return {
    cutAt: Number.POSITIVE_INFINITY,
    cyclic: new Set(),
    negated: false,
    refuted: [],
  };
}

// ── Slices 1–3 ───────────────────────────────────────────────────────────────
// Relation membership (direct + nested userset expansion), multi-hop dotted
// traversal, `.can` recursive sub-checks (memoized, cycle-safe), attribute/
// context conditions, comparisons, boolean logic, and deny-overrides.
// NOT yet: functions, value-algebra methods, plugins.

export function createEngine({
  schema,
  storage,
}: CreateEngineOptions): CheckEngine {
  async function check(
    actor: EntityRef,
    action: string,
    resource: EntityRef,
    context: Record<string, AttributeValue> = {},
  ): Promise<boolean> {
    assertValidId(actor.id);
    assertValidId(resource.id);
    const env: Env = {
      actor,
      resource,
      context,
      schema,
      storage,
      memo: new Map(),
      refuted: new Map(),
      stack: new Map(),
      trace: newTrace(),
    };
    return runCheck(action, resource, env);
  }

  return { check };
}

// One resolution of (actor, action, resource). The memo + cycle stack are shared
// across the whole check() tree (check-semantics §5); actor + context are
// constant, so they aren't part of the key, while `resource` changes as `.can` recurses.
async function runCheck(
  action: string,
  resource: EntityRef,
  env: Env,
): Promise<boolean> {
  const key = encodeKey(action, resource.type, resource.id);
  const openAt = env.stack.get(key);
  if (openAt !== undefined) {
    env.trace.cutAt = Math.min(env.trace.cutAt, openAt);
    return false; // cycle → contributes nothing
  }
  const cached = env.memo.get(key);
  if (cached && !anyInProgress(cached.cyclic, env.stack)) {
    relyOn(env.trace, key, cached);
    return cached.value;
  }
  const refutedAt = env.refuted.get(key);
  if (refutedAt !== undefined) {
    env.trace.cutAt = Math.min(env.trace.cutAt, refutedAt);
    return false;
  }

  const depth = env.stack.size;
  const trace = newTrace();
  env.stack.set(key, depth);
  let result = false;
  try {
    const candidates = env.schema.rules.filter(
      (r) =>
        r.actor === env.actor.type &&
        r.resource === resource.type &&
        r.actions.includes(action),
    );
    const evalEnv: Env = { ...env, resource, trace };

    // Deny-overrides: a passing deny revokes; otherwise ≥1 passing allow grants.
    let allowed = false;
    let denied = false;
    for (const rule of candidates) {
      const passed =
        rule.mode === "deny"
          ? await evalNegated(rule.condition, evalEnv)
          : toBool(await evalExpr(rule.condition, evalEnv));
      if (rule.mode === "deny") {
        if (passed) {
          denied = true;
          break;
        }
      } else if (passed) {
        allowed = true;
      }
    }
    result = allowed && !denied;
  } finally {
    env.stack.delete(key);
  }
  closeSubCheck(key, depth, result, trace, env);
  return result;
}

// Decide what may be reused from a sub-check that just finished, and pass on to
// the one around it what its own result now relies on.
function closeSubCheck(
  key: string,
  depth: number,
  value: boolean,
  trace: Trace,
  env: Env,
): void {
  const outer = env.trace;
  // Every cycle met below closed at or below this sub-check.
  const final = trace.cutAt >= depth;

  if (!value && !trace.negated) {
    // Without negation, counting more sub-checks as false can't turn this one
    // true. The results below that counted it as false were right to do so, so
    // they hold for as long as this one does: for good if it's final.
    if (final) {
      env.memo.set(key, { value, cyclic: NO_KEYS, negated: false });
      for (const k of trace.refuted) {
        env.refuted.delete(k);
        env.memo.set(k, { value: false, cyclic: NO_KEYS, negated: false });
      }
      return;
    }
    for (const k of trace.refuted) {
      env.refuted.set(k, Math.min(env.refuted.get(k)!, trace.cutAt));
      outer.refuted.push(k);
    }
    env.refuted.set(key, trace.cutAt);
    outer.refuted.push(key);
  } else {
    // Results below may have counted this one as false, wrongly: forget them.
    for (const k of trace.refuted) env.refuted.delete(k);
  }

  if (final) {
    const entry = { value, cyclic: trace.cyclic, negated: trace.negated };
    env.memo.set(key, entry);
    relyOn(outer, key, entry);
  } else {
    // Relies on an outer sub-check that is still open.
    outer.cutAt = Math.min(outer.cutAt, trace.cutAt);
    outer.negated ||= trace.negated;
    outer.cyclic.add(key);
    for (const k of trace.cyclic) outer.cyclic.add(k);
  }
}

// Evaluate the inside of a `not` or a deny, noting whether it met a cycle.
async function evalNegated(expr: CompiledExpr, env: Env): Promise<boolean> {
  const { trace } = env;
  const inner: Trace = { ...newTrace(), refuted: trace.refuted };
  const passed = toBool(await evalExpr(expr, { ...env, trace: inner }));
  trace.cutAt = Math.min(trace.cutAt, inner.cutAt);
  for (const k of inner.cyclic) trace.cyclic.add(k);
  trace.negated ||=
    inner.negated || inner.cyclic.size > 0 || inner.cutAt !== Number.POSITIVE_INFINITY;
  return passed;
}

function anyInProgress(keys: Set<string>, stack: Map<string, number>): boolean {
  for (const key of keys) if (stack.has(key)) return true;
  return false;
}

/** Record that a final result was used. One that met no cycle needs no record. */
function relyOn(trace: Trace, key: string, entry: MemoEntry): void {
  if (entry.cyclic.size === 0) return;
  trace.negated ||= entry.negated;
  trace.cyclic.add(key);
  for (const k of entry.cyclic) trace.cyclic.add(k);
}

async function evalExpr(expr: CompiledExpr, env: Env): Promise<Value> {
  switch (expr.type) {
    case "literal":
      return expr.value;
    case "field":
      return resolveField(expr, env);
    case "and": {
      for (const c of expr.conditions) {
        if (!toBool(await evalExpr(c, env))) return false;
      }
      return true;
    }
    case "or": {
      for (const c of expr.conditions) {
        if (toBool(await evalExpr(c, env))) return true;
      }
      return false;
    }
    case "not":
      return !(await evalNegated(expr.condition, env));
    case "eq":
    case "neq":
    case "gt":
    case "gte":
    case "lt":
    case "lte":
      return compare(
        expr.type,
        await evalExpr(expr.left, env),
        await evalExpr(expr.right, env),
      );
    case "check":
      return evalCheck(expr, env);
    case "in":
      return evalIn(expr, env);
    default:
      throw new Error(
        `check engine: unsupported IR node '${(expr as { type: string }).type}'`,
      );
  }
}

// `value.in(set)` — membership in an array (e.g. region ∈ allowed_region).
async function evalIn(
  expr: { value: CompiledExpr; set: CompiledExpr },
  env: Env,
): Promise<boolean> {
  const value = await evalExpr(expr.value, env);
  const set = await evalExpr(expr.set, env);
  if (value === ABSENT || set === ABSENT || !Array.isArray(set)) return false;
  const v = norm(value);
  return set.some((el) => norm(el) === v);
}

async function resolveField(
  expr: CompiledFieldExpr,
  env: Env,
): Promise<Value> {
  const { on, path } = expr;

  if (on === "context") {
    if (path.length !== 1) {
      throw new Error(`check engine: bad context path '${path.join(".")}'`);
    }
    const v = env.context[path[0]!];
    return v === undefined ? ABSENT : v;
  }

  const entity = on === "actor" ? env.actor : env.resource;
  if (path.length === 0) {
    throw new Error(`check engine: empty field path on '${on}'`);
  }
  const entityIR = env.schema.entities[entity.type];
  if (!entityIR) {
    throw new Error(`check engine: unknown entity type '${entity.type}'`);
  }

  if (path.length === 1) {
    const segment = path[0]!;
    if (segment in entityIR.attributes) {
      const rec = await env.storage.readAttributes({ entity, attributes: [segment] });
      const v = rec?.values[segment];
      return v === undefined ? ABSENT : v;
    }
    if (segment in entityIR.relations) {
      // Relation as a predicate: is the actor a member of (entity, segment)?
      return member(entity, segment, env.actor, env, new Set());
    }
    throw new Error(
      `check engine: '${segment}' is not an attribute or relation of '${entity.type}'`,
    );
  }

  // Multi-hop: traverse the leading relations to a set of objects, then test
  // membership of the terminal relation on each (existential along the path).
  return resolveTraversal(entity, path, env);
}

async function resolveTraversal(
  entity: EntityRef,
  path: string[],
  env: Env,
): Promise<boolean> {
  const frontier = await resolveObjects(entity, path.slice(0, -1), env);
  const last = path[path.length - 1]!;
  for (const obj of frontier) {
    const ir = env.schema.entities[obj.type];
    if (ir && last in ir.attributes) {
      throw new Error(
        `check engine: multi-hop path ending in attribute '${obj.type}.${last}' not supported (slice 2)`,
      );
    }
    if (await member(obj, last, env.actor, env, new Set())) return true;
  }
  return false;
}

// `.can(action)` — resolve the target object(s) along `path`, then recursively
// check `action` on each (existential).
async function evalCheck(
  node: { action: string; on: "actor" | "resource" | "context"; path: string[] },
  env: Env,
): Promise<boolean> {
  if (node.on === "context") {
    throw new Error(`check engine: '.can' target cannot be context`);
  }
  const root = node.on === "actor" ? env.actor : env.resource;
  const targets = await resolveObjects(root, node.path, env);
  for (const target of targets) {
    if (await runCheck(node.action, target, env)) return true;
  }
  return false;
}

// Follow a chain of relations to the concrete entities at the end of the path.
// An empty path yields the entity itself.
async function resolveObjects(
  entity: EntityRef,
  path: string[],
  env: Env,
): Promise<EntityRef[]> {
  let frontier: EntityRef[] = [entity];
  for (const seg of path) {
    const next: EntityRef[] = [];
    for (const obj of frontier) {
      const ir = env.schema.entities[obj.type];
      if (!ir || !(seg in ir.relations)) {
        throw new Error(
          `check engine: traversal segment '${obj.type}.${seg}' is not a relation`,
        );
      }
      next.push(...(await objectsOf(obj, seg, env)));
    }
    frontier = next;
    if (frontier.length === 0) return [];
  }
  return frontier;
}

/** Concrete-entity subjects of (object, relation). Usersets are expanded by `member`, not traversed here. */
async function objectsOf(
  object: EntityRef,
  relation: string,
  env: Env,
): Promise<EntityRef[]> {
  const tuples = await env.storage.readTuples({
    entity: { type: object.type, id: object.id },
    relation,
  });
  return tuples
    .filter((tp) => tp.subject.relation === undefined)
    .map((tp) => ({ type: tp.subject.type, id: tp.subject.id }));
}

/**
 * Is `subject` a member of (object, relation)? Direct tuples match by identity;
 * userset subjects (`group:eng#member`) recurse. `seen` breaks cycles.
 */
async function member(
  object: EntityRef,
  relation: string,
  subject: EntityRef,
  env: Env,
  seen: Set<string>,
): Promise<boolean> {
  const key = encodeKey(object.type, object.id, relation);
  if (seen.has(key)) return false; // cycle guard
  seen.add(key);

  const tuples = await env.storage.readTuples({
    entity: { type: object.type, id: object.id },
    relation,
  });
  for (const tp of tuples) {
    if (tp.subject.relation === undefined) {
      if (tp.subject.type === subject.type && tp.subject.id === subject.id) {
        return true;
      }
    } else if (
      await member(
        { type: tp.subject.type, id: tp.subject.id },
        tp.subject.relation,
        subject,
        env,
        seen,
      )
    ) {
      return true;
    }
  }
  return false;
}

function toBool(v: Value): boolean {
  // Only a real `true` is truthy; ABSENT and non-boolean values fail closed.
  return v === true;
}

function compare(
  op: "eq" | "neq" | "gt" | "gte" | "lt" | "lte",
  left: Value,
  right: Value,
): boolean {
  if (left === ABSENT || right === ABSENT) return false; // fail-closed
  const l = norm(left);
  const r = norm(right);
  switch (op) {
    case "eq":
      return l === r;
    case "neq":
      return l !== r;
    case "gt":
      return (l as number) > (r as number);
    case "gte":
      return (l as number) >= (r as number);
    case "lt":
      return (l as number) < (r as number);
    case "lte":
      return (l as number) <= (r as number);
  }
}

function norm(v: Exclude<Value, typeof ABSENT>): number | string | boolean {
  return v instanceof Date ? v.getTime() : (v as number | string | boolean);
}
