import { describe, expect, test } from "bun:test";
import { t } from "./datatype";
import { entity } from "./entity";
import { policies } from "./policies";
import { compileSchema, type Schema } from "./schema";
import { InvalidIdError, StorageError } from "./error";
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

    describe("entity ids", () => {
      const org = (id: string) => ({ type: "org", id });
      const user = (id: string) => ({ type: "user", id });

      // Ids shaped like the inside of a joined key, for likely separators and
      // for the characters an escaping scheme could get wrong.
      const separators = [" ", ":", "#", "|", "/", ",", ".", "@", "%", "_", "\\", "'", '"', '","', "\\0", "%00"];
      const ids = separators.flatMap((sep) => [
        ["acme", "admin", "user", "mallory"].join(sep) + sep,
        ["acme", "admin", "user", "mallory"].join(sep),
        `${sep}acme`,
        `acme${sep}`,
        `mallory${sep}member`,
      ]).filter((id) => id.trim() === id);

      test("tuples with separators in their ids stay apart", async () => {
        const s = await factory();
        await s.setSchema(schema);
        await s.writeTuples(
          ids.map((id) => ({ entity: org(id), relation: "member", subject: user("mallory") })),
        );
        await s.writeTuples(
          ids.map((id) => ({ entity: org("globex"), relation: "member", subject: user(id) })),
        );
        expect(await s.readTuples({ entity: org("acme") })).toEqual([]);
        expect(await s.readTuples({ relation: "admin" })).toEqual([]);
        for (const id of ids) {
          expect(await s.readTuples({ entity: org(id) })).toEqual([
            { entity: org(id), relation: "member", subject: user("mallory") },
          ]);
        }
        const subjects = await s.readTuples({ entity: org("globex") });
        expect(subjects.map((tp) => tp.subject.id).sort()).toEqual([...ids].sort());
        expect(subjects.every((tp) => tp.subject.relation === undefined)).toBe(true);
      });

      test("attributes with separators in their ids stay apart", async () => {
        const s = await factory();
        await s.setSchema(schema);
        await s.writeAttributes(ids.map((id) => ({ entity: user(id), values: { email: id } })));
        expect(await s.readAttributes({ entity: user("acme") })).toBeNull();
        for (const id of ids) {
          expect(await s.readAttributes({ entity: user(id) })).toEqual({
            entity: user(id),
            values: { email: id },
          });
        }
      });

      // The second NUL id once made mallory an admin of acme when joined with NUL.
      const invalid: [string, any][] = [
        ["empty", ""],
        ["blank", " "],
        ["NUL", "acme\0"],
        ["NUL-joined key", "acme\0admin\0user\0mallory\0"],
        ["newline", "acme\n"],
        ["unpaired surrogate", "acme\ud800"],
        ["number", 1],
        ["null", null],
      ];

      test.each(invalid)("refuses an id that is: %s", async (_, id) => {
        const s = await factory();
        await s.setSchema(schema);
        const good = { entity: org("acme"), relation: "admin", subject: user("alice") };
        await s.writeTuples([good]);
        for (const bad of [
          { ...good, entity: org(id) },
          { ...good, subject: user(id) },
        ]) {
          // Refused as a whole: the valid tuple isn't written or deleted either.
          const other = { ...good, subject: user("bob") };
          await expect(s.writeTuples([other, bad])).rejects.toThrow(InvalidIdError);
          await expect(s.deleteTuples([good, bad])).rejects.toThrow(InvalidIdError);
        }
        await expect(
          s.writeAttributes([{ entity: user(id), values: { email: "a@x" } }]),
        ).rejects.toThrow(InvalidIdError);
        await expect(s.readAttributes({ entity: user(id) })).rejects.toThrow(InvalidIdError);
        // Must not be taken for "no filter", which returns everyone's tuples.
        await expect(s.readTuples({ entity: org(id) })).rejects.toThrow(InvalidIdError);
        await expect(s.readTuples({ subject: user(id) })).rejects.toThrow(InvalidIdError);
        expect(await s.readTuples({})).toEqual([good]);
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
