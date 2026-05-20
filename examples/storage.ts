import { compileSchema, policies, StorageError } from "@mntr/core";
import { MemoryStorage } from "@mntr/storage-memory";
import * as E from "./full";

const schema = compileSchema({
  entities: [E.User, E.Bot, E.Organization, E.Team, E.Role, E.Folder],
  policies: policies(),
});

const storage = new MemoryStorage();
await storage.setSchema(schema);

// ---- writes ----------------------------------------------------------------
const w1 = await storage.writeTuples([
  { entity: { type: "organization", id: "acme" }, relation: "admin",  subject: { type: "user", id: "alice" } },
  { entity: { type: "organization", id: "acme" }, relation: "member", subject: { type: "user", id: "bob"   } },
  { entity: { type: "organization", id: "acme" }, relation: "member", subject: { type: "user", id: "alice" } },
]);
console.log("zookie after first write:", w1.zookie);

await storage.writeAttributes([
  {
    entity: { type: "user", id: "alice" },
    values: { email: "alice@acme.test", trust_level: 4 },
  },
]);
// upsert merges — second call keeps email, adds mfa_enabled
await storage.writeAttributes([
  {
    entity: { type: "user", id: "alice" },
    values: { mfa_enabled: true },
  },
]);

// ---- reads -----------------------------------------------------------------
console.log("\nall acme tuples:");
console.log(await storage.readTuples({ entity: { type: "organization", id: "acme" } }));

console.log("\nmembers across all orgs:");
console.log(await storage.readTuples({ relation: "member" }));

console.log("\nalice attributes:");
console.log(await storage.readAttributes({ entity: { type: "user", id: "alice" } }));

// ---- snapshot read --------------------------------------------------------
const w2 = await storage.writeTuples([
  { entity: { type: "organization", id: "acme" }, relation: "admin", subject: { type: "user", id: "carol" } },
]);

console.log("\ntuples at the *old* zookie (carol NOT visible):");
console.log(await storage.readTuples({ relation: "admin" }, { atLeastAsFresh: w1.zookie }));

console.log("\ntuples at the *new* zookie (carol visible):");
console.log(await storage.readTuples({ relation: "admin" }, { atLeastAsFresh: w2.zookie }));

// ---- validation error -----------------------------------------------------
try {
  await storage.writeTuples([
    { entity: { type: "organization", id: "acme" }, relation: "nope", subject: { type: "user", id: "alice" } },
  ]);
} catch (err) {
  console.log("\nexpected validation error:", err instanceof StorageError ? err.message : err);
}
