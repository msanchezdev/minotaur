//-----------------------------------------------------------------------------
// Example 2: RBAC
// https://play.permify.co/?s=rbac
//-----------------------------------------------------------------------------
// entity user {}
//
// entity organization {
//
//     // roles
//     relation admin @user
//     relation member @user
//     relation manager @user
//     relation agent @user
//
//     // organization files access permissions
//     permission view_files = admin or manager or (member not agent)
//     permission delete_file = admin
//
//     // vendor files access permissions
//     permission view_vendor_files = admin or manager or agent
//     permission delete_vendor_file = agent
//
// }
//-----------------------------------------------------------------------------

import { or } from "../../src";
import { entity } from "../../src/entity";
import { policies } from "../../src/policies";

export const User = entity("User");
export const Organization = entity("Organization", {
  relations: {
    // Roles
    admin: User,
    member: User,
    manager: User,
    agent: User,
  },
});

export default policies()
  // Organization files access permissions
  .allow(User, "view_files", Organization, {
    if: (_, { admin, manager, member, agent }) =>
      or(admin, manager, member.and(agent.not())),
  })
  .allow(User, "delete_file", Organization, {
    if: (_, org) => org.admin,
  })
  // Vendor files access permissions
  .allow(User, "view_vendor_files", Organization, {
    if: (_, org) => org.admin.or(org.manager).or(org.agent),
  })
  .allow(User, "delete_vendor_file", Organization, {
    if: (_, org) => org.agent,
  });
