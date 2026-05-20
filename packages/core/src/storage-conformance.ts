import { describe, expect, test } from "bun:test";
import { t } from "./datatype";
import { entity } from "./entity";
import { policies } from "./policies";
import { compileSchema, type Schema } from "./schema";
import { StorageError } from "./error";
import type {
  Storage,
  Tuple,
} from "./storage";

function buildFixtureSchema(): Schema {
  const User = entity("user", {
    attributes: {
      email: t.string(),
      trust_level: t.number(),
      active: t.boolean(),
    },
  });
  const Org = entity("org", {
    attributes: { name: t.string() },
    relations: {
      admin: User,
      member: User,
    },
  });
  return compileSchema({
    entities: [User, Org],
    policies: policies(),
  });
}

export function runStorageConformance(
  name: string,
  factory: () => Promise<Storage>,
): void {
  describe(`Storage conformance — ${name}`, () => {
    const schema = buildFixtureSchema();

    describe("schema binding", () => {
      test("writes before setSchema throw", async () => {
        const s = await factory();
        await expect(
          s.writeTuples([
            {
              entity: { type: "org", id: "acme" },
              relation: "admin",
              subject: { type: "user", id: "alice" },
            },
          ]),
        ).rejects.toThrow(StorageError);
      });

      test("after setSchema, valid writes succeed", async () => {
        const s = await factory();
        await s.setSchema(schema);
        const result = await s.writeTuples([
          {
            entity: { type: "org", id: "acme" },
            relation: "admin",
            subject: { type: "user", id: "alice" },
          },
        ]);
        expect(typeof result.zookie).toBe("string");
      });
    });

    describe("tuple read/write", () => {
      const baseTuples: Tuple[] = [
        {
          entity: { type: "org", id: "acme" },
          relation: "admin",
          subject: { type: "user", id: "alice" },
        },
        {
          entity: { type: "org", id: "acme" },
          relation: "member",
          subject: { type: "user", id: "alice" },
        },
        {
          entity: { type: "org", id: "acme" },
          relation: "member",
          subject: { type: "user", id: "bob" },
        },
        {
          entity: { type: "org", id: "globex" },
          relation: "admin",
          subject: { type: "user", id: "carol" },
        },
        {
          entity: { type: "org", id: "globex" },
          relation: "member",
          subject: { type: "user", id: "alice" },
        },
      ];

      const seed = async (): Promise<Storage> => {
        const s = await factory();
        await s.setSchema(schema);
        await s.writeTuples(baseTuples);
        return s;
      };

      test("filter by entity id", async () => {
        const s = await seed();
        const rows = await s.readTuples({
          entity: { type: "org", id: "acme" },
        });
        expect(rows).toHaveLength(3);
      });

      test("filter by entity type only", async () => {
        const s = await seed();
        const rows = await s.readTuples({ entity: { type: "org" } });
        expect(rows).toHaveLength(5);
      });

      test("filter by relation", async () => {
        const s = await seed();
        const rows = await s.readTuples({ relation: "admin" });
        expect(rows).toHaveLength(2);
      });

      test("filter by subject id", async () => {
        const s = await seed();
        const rows = await s.readTuples({
          subject: { type: "user", id: "alice" },
        });
        expect(rows).toHaveLength(3);
      });

      test("dedup on duplicate writes", async () => {
        const s = await factory();
        await s.setSchema(schema);
        const dup: Tuple = {
          entity: { type: "org", id: "acme" },
          relation: "admin",
          subject: { type: "user", id: "alice" },
        };
        await s.writeTuples([dup]);
        await s.writeTuples([dup]);
        const rows = await s.readTuples({});
        expect(rows).toHaveLength(1);
      });

      test("delete removes tuples, missing tuples are silently ignored", async () => {
        const s = await seed();
        await s.deleteTuples([
          {
            entity: { type: "org", id: "acme" },
            relation: "admin",
            subject: { type: "user", id: "alice" },
          },
          {
            // missing
            entity: { type: "org", id: "acme" },
            relation: "admin",
            subject: { type: "user", id: "nobody" },
          },
        ]);
        const rows = await s.readTuples({
          entity: { type: "org", id: "acme" },
          relation: "admin",
        });
        expect(rows).toHaveLength(0);
      });
    });

    describe("validation", () => {
      test("unknown relation throws", async () => {
        const s = await factory();
        await s.setSchema(schema);
        await expect(
          s.writeTuples([
            {
              entity: { type: "org", id: "acme" },
              relation: "nope",
              subject: { type: "user", id: "alice" },
            },
          ]),
        ).rejects.toThrow(/relation 'nope'/);
      });

      test("wrong subject type throws", async () => {
        const s = await factory();
        await s.setSchema(schema);
        await expect(
          s.writeTuples([
            {
              entity: { type: "org", id: "acme" },
              relation: "admin",
              subject: { type: "org", id: "globex" },
            },
          ]),
        ).rejects.toThrow(/subject type 'org'/);
      });

      test("unknown entity type throws", async () => {
        const s = await factory();
        await s.setSchema(schema);
        await expect(
          s.writeTuples([
            {
              entity: { type: "ghost", id: "1" },
              relation: "admin",
              subject: { type: "user", id: "alice" },
            },
          ]),
        ).rejects.toThrow(/entity type 'ghost'/);
      });
    });

    describe("attributes", () => {
      test("upsert merges, doesn't replace", async () => {
        const s = await factory();
        await s.setSchema(schema);
        await s.writeAttributes([
          {
            entity: { type: "user", id: "alice" },
            values: { email: "a@example.com" },
          },
        ]);
        await s.writeAttributes([
          {
            entity: { type: "user", id: "alice" },
            values: { trust_level: 5 },
          },
        ]);
        const rec = await s.readAttributes({
          entity: { type: "user", id: "alice" },
        });
        expect(rec).not.toBeNull();
        expect(rec!.values).toEqual({
          email: "a@example.com",
          trust_level: 5,
        });
      });

      test("filtered read returns only requested attributes", async () => {
        const s = await factory();
        await s.setSchema(schema);
        await s.writeAttributes([
          {
            entity: { type: "user", id: "alice" },
            values: { email: "a@x", trust_level: 3, active: true },
          },
        ]);
        const rec = await s.readAttributes({
          entity: { type: "user", id: "alice" },
          attributes: ["email", "active"],
        });
        expect(rec!.values).toEqual({ email: "a@x", active: true });
      });

      test("read for missing entity returns null", async () => {
        const s = await factory();
        await s.setSchema(schema);
        const rec = await s.readAttributes({
          entity: { type: "user", id: "nobody" },
        });
        expect(rec).toBeNull();
      });

      test("wrong type for declared attribute throws", async () => {
        const s = await factory();
        await s.setSchema(schema);
        await expect(
          s.writeAttributes([
            {
              entity: { type: "user", id: "alice" },
              values: { trust_level: "five" as any },
            },
          ]),
        ).rejects.toThrow(/attribute 'trust_level'/);
      });

      test("unknown attribute throws", async () => {
        const s = await factory();
        await s.setSchema(schema);
        await expect(
          s.writeAttributes([
            {
              entity: { type: "user", id: "alice" },
              values: { nickname: "ali" } as any,
            },
          ]),
        ).rejects.toThrow(/attribute 'nickname'/);
      });
    });

    describe("zookies", () => {
      test("each write returns a zookie; later zookies sort after earlier ones", async () => {
        const s = await factory();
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
        const z2 = (
          await s.writeTuples([
            {
              entity: { type: "org", id: "acme" },
              relation: "member",
              subject: { type: "user", id: "bob" },
            },
          ])
        ).zookie;
        expect(z1).not.toEqual(z2);
        expect(z1 < z2).toBe(true);
      });
    });

    describe("snapshots", () => {
      test("atLeastAsFresh returns historical state", async () => {
        const s = await factory();
        if (!s.capabilities.snapshots) return;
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
        const z2 = (
          await s.writeTuples([
            {
              entity: { type: "org", id: "acme" },
              relation: "member",
              subject: { type: "user", id: "bob" },
            },
          ])
        ).zookie;
        const atZ1 = await s.readTuples(
          { entity: { type: "org" } },
          { atLeastAsFresh: z1 },
        );
        expect(atZ1).toHaveLength(1);
        const atZ2 = await s.readTuples(
          { entity: { type: "org" } },
          { atLeastAsFresh: z2 },
        );
        expect(atZ2).toHaveLength(2);
      });
    });
  });
}
