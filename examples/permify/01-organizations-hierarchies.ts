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

import { entity, policies } from "../../src";

export const User = entity("User");
export const Organization = entity("Organization", {
  relations: {
    admin: User,
    member: User,
  },
});
export const Repository = entity("Repository", {
  relations: {
    parent: () => Repository,
    owner: User,
  },
});

console.log('Repository =', Repository);
console.log('Repository.parent =', Repository.parent);
console.log('Repository.parent.parent =', Repository.parent.parent);

export default policies()
  .allow(User, "edit", Repository, {
    if: (_, repo) => repo.parent.admin.or(repo.owner),
  })
  .allow(User, "delete", Repository, {
    if: (_, repo) => repo.owner,
  });
