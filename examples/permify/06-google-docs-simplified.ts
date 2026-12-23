//-----------------------------------------------------------------------------
// Example 6: Google Docs Simplified
// https://play.permify.co/?s=google-docs-simplified
// Adapted from Permify (Apache-2.0) and changed; see NOTICE.
//-----------------------------------------------------------------------------
// entity organization {
//     relation administrator @user @group#direct_member @group#manager
//     relation direct_member @user
//     permission admin  = administrator
//     permission member = direct_member or administrator or group.member
// }
// entity group {
//     relation manager       @user @group#direct_member @group#manager
//     relation direct_member @user @group#direct_member @group#manager
//     permission member = direct_member or manager
// }
// entity document {
//     relation org     @organization
//     relation viewer  @user @group#direct_member @group#manager
//     relation manager @user @group#direct_member @group#manager
//     action edit = manager or org.admin
//     action view = viewer or manager or org.admin
// }
//-----------------------------------------------------------------------------

import { entity, policies } from "@mntr/core";

export const User = entity("user");

// Groups nest: a group's members may themselves be other groups' members, so
// the userset targets are self-referential (hence the lazy `() =>`).
export const Group = entity("group", {
  relations: {
    manager: [User, () => Group.direct_member, () => Group.manager],
    direct_member: [User, () => Group.direct_member, () => Group.manager],
  },
});

export const Organization = entity("organization", {
  relations: {
    group: Group,
    document: () => Document,
    administrator: [User, Group.direct_member, Group.manager],
    direct_member: User,
  },
});

export const Document = entity("document", {
  relations: {
    org: Organization,
    viewer: [User, Group.direct_member, Group.manager],
    manager: [User, Group.direct_member, Group.manager],
  },
});

// Dotted = relation (tuple lookup). `.can('x')` = the target's `x` permission
// (a recursive sub-check). So `org.administrator` dots (it's a relation) but
// `doc.org.can('admin')` / `org.group.can('member')` use `.can` (permissions).
export default policies()
  .allow(User, "admin", Organization, {
    if: (_, org) => org.administrator,
  })
  .allow(User, "member", Organization, {
    if: (_, org) =>
      org.direct_member.or(org.administrator).or(org.group.can("member")),
  })
  .allow(User, "member", Group, {
    if: (_, group) => group.direct_member.or(group.manager),
  })
  .allow(User, "edit", Document, {
    if: (_, doc) => doc.manager.or(doc.org.can("admin")),
  })
  .allow(User, "view", Document, {
    if: (_, doc) => doc.viewer.or(doc.manager).or(doc.org.can("admin")),
  });
