//-----------------------------------------------------------------------------
// Example 3: Custom Roles
// https://play.permify.co/?s=custom-roles
//----------------------------------------------------------------------------
// entity user {}
//
// entity role {
//     // Defines a relation where each role can be assigned to a user.
//     relation assignee @user
// }
//
// entity dashboard {
//     // Represents a relation where users (via their roles) can view the dashboard.
//     relation view @role#assignee
//     // Represents a relation where users (via their roles) can edit the dashboard.
//     relation edit @role#assignee
// }
//
// entity task {
//     // Represents a relation where users (via their roles) can view the task.
//     relation view @role#assignee
//     // Represents a relation where users (via their roles) can edit the task.
//     relation edit @role#assignee
// }
//----------------------------------------------------------------------------

import { policies } from "../../src";
import { entity } from "../../src/entity";

export const User = entity("User");
export const Role = entity("Role", {
  relations: {
    assignee: User,
  },
});
export const Dashboard = entity("Dashboard", {
  relations: {
    view: Role.assignee,
    edit: Role.assignee,
  },
});
export const Task = entity("Task", {
  relations: {
    view: Role.assignee,
    edit: Role.assignee,
  },
});

// export const User = entity("User");
// export const Role = entity("Role", {
//   relations: {
//     assignee: User,
//   },
// });
// export const Dashboard = entity("Dashboard", {
//   relations: {
//     view: Role,
//     edit: Role,
//   },
// });
// export const Task = entity("Task", {
//   relations: {
//     view: User,
//     edit: User,
//   },
// });
//
// export default policies()
//   .allow(User, "view", Dashboard, { if: (_, dash) => dash.view.assignee });
