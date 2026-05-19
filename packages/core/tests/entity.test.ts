import { describe, test, expect, expectTypeOf } from "bun:test";
import { entity, getEntityMeta, getEntityName } from "../src/entity";
import { t } from "../src/datatype";
import { symMeta } from "../src/symbols";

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
    test("direct entity ref resolves to the entity", () => {
      const User = entity("user");
      const Folder = entity("folder", {
        relations: {
          owner: User,
        },
      });

      expect(Folder).toHaveProperty("owner");
      expect((Folder as any).owner).toBe(User);
    });

    test("array of one entity unwraps to that entity", () => {
      const User = entity("user");
      const Folder = entity("folder", {
        relations: {
          owner: [User],
        },
      });

      expect((Folder as any).owner).toBe(User);
    });

    test("array of multiple entities returns a union with .as()", () => {
      const User = entity("user");
      const Service = entity("service");
      const Folder = entity("folder", {
        relations: {
          owner: [User, Service],
        },
      });

      const owner = (Folder as any).owner;
      expect(owner).toHaveProperty("as");
      expect(typeof owner.as).toBe("function");
    });

    test("function thunk is invoked on access", () => {
      const Folder = entity("folder", {
        relations: {
          parent: (): any => Folder,
        },
      });

      expect((Folder as any).parent).toBe(Folder);
    });

    test("relation result is cached", () => {
      let calls = 0;
      const User = entity("user");
      const Folder = entity("folder", {
        relations: {
          owner: () => {
            calls += 1;
            return User;
          },
        },
      });

      void (Folder as any).owner;
      void (Folder as any).owner;
      expect(calls).toBe(1);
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
