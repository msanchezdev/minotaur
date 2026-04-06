//-----------------------------------------------------------------------------
// Example 1: Organizations & Hierarchies
// https://play.permify.co/?s=organizations-hierarchies
//-----------------------------------------------------------------------------
// entity user {}
//
// entity organization {
//     // organizational roles
//     relation admin @user
//     relation member @user
// }
//
// entity repository {
//     // represents repositories parent organization
//     relation parent @organization
//
//     // represents owner of this repository
//     relation owner  @user
//
//     // permissions
//     permission edit   = parent.admin or owner
//     permission delete = owner
// }
//-----------------------------------------------------------------------------

import { entity } from "../../src/entity";

export const User = entity("User");
export const Organization = entity("Organization", {
  relations: {
    admin: User,
    member: User,
  },
});
export const Repository = entity("Repository", {
  relations: {
    parent: Organization,
    owner: User,
  },
});

allow(User)
  .to("edit")
  .own(Repository)
  .or(({ object: repo }) => repo.parent.admin.eq(subject));

allow(User).to("delete").own(Repository);
