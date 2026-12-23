//-----------------------------------------------------------------------------
// Example 4: User Groups
// https://play.permify.co/?s=user-groups
// Adapted from Permify (Apache-2.0) and changed; see NOTICE.
//-----------------------------------------------------------------------------
// entity organization {
//     relation admin @user
//     relation member @user
// }
// entity team {
//     relation owner @user
//     relation member @user
//     relation org @organization
//     permission edit = org.admin or owner
//     permission delete = org.admin or owner
//     permission invite = org.admin and (owner or member)
//     permission remove_user = owner
// }
// entity project {
//     relation team @team
//     relation org @organization
//     permission view = org.admin or team.member
//     permission edit = org.admin or team.member
//     permission delete = team.member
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

export const Team = entity("team", {
  relations: {
    owner: User,
    member: User,
    org: Organization,
  },
});

export const Project = entity("project", {
  relations: {
    team: Team,
    org: Organization,
  },
});

// Note: here `admin`/`member` are *relations* on org/team (not permissions), so
// every cross-entity reference dots — no `.can` needed in this one.
export default policies()
  .allow(User, ["edit", "delete"], Team, {
    if: (_, team) => team.org.admin.or(team.owner),
  })
  .allow(User, "invite", Team, {
    if: (_, team) => team.org.admin.and(team.owner.or(team.member)),
  })
  .allow(User, "remove_user", Team, {
    if: (_, team) => team.owner,
  })
  .allow(User, ["view", "edit"], Project, {
    if: (_, proj) => proj.org.admin.or(proj.team.member),
  })
  .allow(User, "delete", Project, {
    if: (_, proj) => proj.team.member,
  });
