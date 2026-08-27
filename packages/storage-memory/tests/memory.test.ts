import { describe, expect, test } from "bun:test";
import { compileSchema, policies, StorageError, t, entity } from "@mntr/core";
import { MemoryStorage, decodeZookie, encodeZookie } from "@mntr/storage-memory";

function fixture() {
  const User = entity("user", { attributes: { email: t.string() } });
  const Org = entity("org", {
    attributes: { name: t.string() },
    relations: { admin: User },
  });
  const schema = compileSchema({
    entities: [User, Org],
    policies: policies(),
  });
  return { schema };
}

describe("MemoryStorage — adapter-specific", () => {
  test("snapshot GC throws 'zookie expired' for tokens beyond retention", async () => {
    const { schema } = fixture();
    const s = new MemoryStorage({ snapshotRetention: 2 });
    await s.setSchema(schema);

    const z1 = (
      await s.writeTuples([
        {
          entity: { type: "org", id: "acme" },
          relation: "admin",
          subject: { type: "user", id: "alice" },
        },
      ])
    ).zookie;

    // Two more writes push z1 out of the retention window.
    await s.writeTuples([
      {
        entity: { type: "org", id: "acme" },
        relation: "admin",
        subject: { type: "user", id: "bob" },
      },
    ]);
    await s.writeTuples([
      {
        entity: { type: "org", id: "acme" },
        relation: "admin",
        subject: { type: "user", id: "carol" },
      },
    ]);

    await expect(
      s.readTuples({ entity: { type: "org" } }, { atLeastAsFresh: z1 }),
    ).rejects.toThrow(/zookie expired/);
  });

  test("invalid zookie payload throws StorageError", async () => {
    expect(() => decodeZookie("not-base64-{}")).toThrow(StorageError);
  });

  test("zookies encode the monotonic counter", () => {
    const a = encodeZookie(1);
    const b = encodeZookie(2);
    expect(a).not.toEqual(b);
    expect(decodeZookie(a).t < decodeZookie(b).t).toBe(true);
  });

  test("userset subjects round-trip and validate against declared usersets", async () => {
    const User = entity("user");
    const Group = entity("group", { relations: { member: User } });
    const Org = entity("org", {
      relations: { administrator: [User, Group.member] },
    });
    const schema = compileSchema({
      entities: [User, Group, Org],
      policies: policies(),
    });
    const s = new MemoryStorage();
    await s.setSchema(schema);

    // A valid userset write: acme's administrators include the eng group's members.
    await s.writeTuples([
      {
        entity: { type: "org", id: "acme" },
        relation: "administrator",
        subject: { type: "group", id: "eng", relation: "member" },
      },
    ]);

    const read = await s.readTuples({
      entity: { type: "org", id: "acme" },
      relation: "administrator",
    });
    expect(read).toHaveLength(1);
    expect(read[0]!.subject).toEqual({
      type: "group",
      id: "eng",
      relation: "member",
    });

    // An undeclared userset target is rejected.
    await expect(
      s.writeTuples([
        {
          entity: { type: "org", id: "acme" },
          relation: "administrator",
          subject: { type: "group", id: "eng", relation: "owner" },
        },
      ]),
    ).rejects.toThrow(/not a valid target/);
  });
});
