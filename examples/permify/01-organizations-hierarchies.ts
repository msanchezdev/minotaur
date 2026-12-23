//-----------------------------------------------------------------------------
// Example 1: Organizations & Hierarchies
// https://play.permify.co/?s=organizations-hierarchies
// Adapted from Permify (Apache-2.0) and changed; see NOTICE.
//-----------------------------------------------------------------------------
// entity user {}
//
// entity organization {
//     relation admin @user
//     relation member @user
// }
//
// entity repository {
//     relation parent @organization
//     relation owner  @user
//     permission edit   = parent.admin or owner
//     permission delete = owner
// }
//-----------------------------------------------------------------------------

import { entity, policies } from "@mntr/core";

export const User = entity("user");

export const Organization = entity("organization", {
  relations: {
    admin: User,
    member: User,
  },
});

export const Repository = entity("repository", {
  relations: {
    parent: Organization,
    owner: User,
  },
});

// `repo.parent.admin` is a multi-hop relation traversal: walk `parent` to the
// org, then resolve `admin` — true when the actor is an admin of that org.
export default policies()
  .allow(User, "edit", Repository, {
    if: (_, repo) => repo.parent.admin.or(repo.owner),
  })
  .allow(User, "delete", Repository, {
    if: (_, repo) => repo.owner,
  });
