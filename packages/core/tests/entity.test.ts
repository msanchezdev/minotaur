import { describe, test, expect, expectTypeOf } from "bun:test";
import {
  entity,
  getEntityMeta,
  getEntityName,
  isRelationRef,
} from "../src/entity";
import { t } from "../src/datatype";
import { symMeta, symRelation } from "../src/symbols";

describe("entity", function () {
  test("name and attributes via [symMeta]", () => {
    const User = entity("user", {
      attributes: {
        email: t.string(),
      },
    });

    expect(User[symMeta].name).toEqual("user");
    expect(User[symMeta].attributes).toHaveProperty("email");
    expect(User[symMeta].attributes.email[symMeta].type).toEqual("string");

    expectTypeOf(User[symMeta].name).toExtend<"user">();
  });

  describe("Relations", () => {
    test("accessing a relation yields a single-hop userset reference", () => {
      const User = entity("user");
      const Folder = entity("folder", {
        relations: {
          owner: User,
        },
      });

      const ref = (Folder as any).owner;
      expect(isRelationRef(ref)).toBe(true);
      expect(ref[symRelation]).toEqual({ entity: Folder, relation: "owner" });
    });

    test("userset reference is cached", () => {
      const User = entity("user");
      const Folder = entity("folder", {
        relations: { owner: User },
      });

      expect((Folder as any).owner).toBe((Folder as any).owner);
    });

    test("a second hop on a userset reference throws (no multi-hop targets)", () => {
      const User = entity("user");
      const Org = entity("org", { relations: { owner: User } });
      const Folder = entity("folder", { relations: { org: Org } });

      // `Folder.org` is the org userset; `.owner` would be a multi-hop target.
      expect(() => (Folder as any).org.owner).toThrow(/multi-hop/i);
    });
  });

  describe("helpers", () => {
    test("getEntityName / getEntityMeta", () => {
      const User = entity("user", { attributes: { email: t.string() } });
      expect(getEntityName(User)).toBe("user");
      expect(getEntityMeta(User).name).toBe("user");
      expect(getEntityMeta(() => User).name).toBe("user");
      expect(getEntityName([User])).toBe("user");
    });
  });
});
