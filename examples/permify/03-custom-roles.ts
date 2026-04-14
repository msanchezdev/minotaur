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

import { entity } from "../../src/entity";
import { policies } from "../../src/policies";

export const User = entity("User");
export const Role = entity("Role", {
  relations: {
    // Defines a relation where each role can be assigned to a user.
    assignee: User,
  }
});
export const Dashboard = entity("Dashboard", {
  relations: {
    // Represents a relation where users (via their roles) can view the dashboard.
    view: Role.relations.assignee,
    // Represents a relation where users (via their roles) can edit the dashboard.
    edit: Role.relations.assignee
  },
});

export const Task = entity("Task", {
  relations: {
    // Represents a relation where users (via their roles) can view the task.
    view: Role.relations.assignee,
    // Represents a relation where users (via their roles) can edit the task.
    edit: Role.relations.assignee,
  },
});

export default policies();
