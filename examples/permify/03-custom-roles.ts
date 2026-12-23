//-----------------------------------------------------------------------------
// Example 3: Custom Roles
// https://play.permify.co/?s=custom-roles
// Adapted from Permify (Apache-2.0) and changed; see NOTICE.
//-----------------------------------------------------------------------------
// entity user {}
//
// entity role {
//     relation assignee @user
// }
//
// entity dashboard {
//     relation view @role#assignee
//     relation edit @role#assignee
// }
//
// entity task {
//     relation view @role#assignee
//     relation edit @role#assignee
// }
//-----------------------------------------------------------------------------

import { entity, policies } from "@mntr/core";

export const User = entity("user");

export const Role = entity("role", {
  relations: {
    assignee: User,
  },
});

// `@role#assignee` is a *userset* target: not "a role", but "the assignees of a
// role". `Role.assignee` (a relation accessed on the entity) denotes it.
export const Dashboard = entity("dashboard", {
  relations: {
    view: Role.assignee,
    edit: Role.assignee,
  },
});

export const Task = entity("task", {
  relations: {
    view: Role.assignee,
    edit: Role.assignee,
  },
});

// Here the relation *is* the permission: granting "view" means "the actor is an
// assignee of a role wired to this dashboard's `view`".
export default policies()
  .allow(User, "view", Dashboard, { if: (_, dash) => dash.view })
  .allow(User, "edit", Dashboard, { if: (_, dash) => dash.edit })
  .allow(User, "view", Task, { if: (_, task) => task.view })
  .allow(User, "edit", Task, { if: (_, task) => task.edit });
