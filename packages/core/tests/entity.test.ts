import { describe, test, expect, expectTypeOf } from "bun:test";
import { entity } from "../src/entity";

describe("entity", function () {
  test("name", () => {
    const User = entity("User");
    const Folder = entity("Folder");

    // Assertions
    expect(User.name).toEqual("User");
    expect(Folder.name).toEqual("Folder");

    // Type tests
    expectTypeOf(User.name).toExtend<"User">();
    expectTypeOf(Folder.name).toExtend<"Folder">();
  });

  describe("Relations", () => {
    test("another entity", () => {
      const User = entity("User");
      const Folder = entity("Folder", {
        relations: {
          owner: User,
        },
      });

      expect(Folder.relations).toHaveProperty("owner");
    });

    test("multiple entity", () => {
      const User = entity("User");
      const Service = entity("Service");
      const Folder = entity("Folder", {
        relations: {
          owner: [User, Service],
        },
      });

      expect(Folder.relations).toHaveProperty("owner");
    });

    test("function to entity", () => {
      const User = entity("User");
      const Service = entity("Service");
      const Folder = entity("Folder", {
        relations: {
          parent: () => Folder,
        },
      });

      expect(Folder.relations).toHaveProperty("parent");
      expect(Folder.relations.parent).toBeFunction();
      const returned = Folder.relations.parent();
      expect(returned).toEqual(Folder);
    });
  });
});
