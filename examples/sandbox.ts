import { entity, policies, t } from "../src";

export const User = entity("user");
export const Service = entity("service");
export const Organization = entity("organization", {
  relations: {
    member: User,
  },
});
export const Folder = entity("folder", {
  attributes: {
    items: t.number(),
    created_at: t.date(),
  },
  relations: {
    org: Organization,
    owner: [User, Service],
    shared_with: User,
    managed_by: Service,
    parent: () => Folder,
  },
});

policies()
  .allow(User, "access", Organization, {
    if: (actor, org) => org.member,
  })
  .allow(User, ["rename", "create", "download"], Folder, {
    if: (actor, folder) => folder.owner.or(actor.can("access", folder.org)),
  });
