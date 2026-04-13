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

