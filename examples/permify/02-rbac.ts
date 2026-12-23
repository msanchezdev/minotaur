//-----------------------------------------------------------------------------
// Example 2: RBAC
// https://play.permify.co/?s=rbac
// Adapted from Permify (Apache-2.0) and changed; see NOTICE.
//-----------------------------------------------------------------------------
// entity user {}
//
// entity organization {
//     // roles
//     relation admin @user
//     relation member @user
//     relation manager @user
//     relation agent @user
//
//     permission view_files         = admin or manager or (member not agent)
//     permission delete_file        = admin
//     permission view_vendor_files  = admin or manager or agent
//     permission delete_vendor_file = agent
// }
//-----------------------------------------------------------------------------

import { entity, or, policies } from "@mntr/core";

export const User = entity("user");

export const Organization = entity("organization", {
  relations: {
    admin: User,
    member: User,
    manager: User,
    agent: User,
  },
});

export default policies()
  // `member not agent`  →  member.and(agent.not())   (exclusion)
  .allow(User, "view_files", Organization, {
    if: (_, { admin, manager, member, agent }) =>
      or(admin, manager, member.and(agent.not())),
  })
  .allow(User, "delete_file", Organization, {
    if: (_, org) => org.admin,
  })
  .allow(User, "view_vendor_files", Organization, {
    if: (_, org) => or(org.admin, org.manager, org.agent),
  })
  .allow(User, "delete_vendor_file", Organization, {
    if: (_, org) => org.agent,
  });
