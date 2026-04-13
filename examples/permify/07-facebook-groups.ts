//-----------------------------------------------------------------------------
// Example 7: Facebook Groups
// https://play.permify.co/?s=facebook-groups
//----------------------------------------------------------------------------
// entity user {}
// 
// entity group {
// 
//     // Relation to represent the members of the group
//     relation member @user
//     // Relation to represent the admins of the group
//     relation admin @user
//     // Relation to represent the moderators of the group
//     relation moderator @user
// 
//     // Permissions for the group entity
//     action create = member
//     action join = member
//     action leave = member
//     action invite_to_group = admin
//     action remove_from_group = admin or moderator
//     action edit_settings = admin or moderator
//     action post_to_group = member
//     action comment_on_post = member
//     action view_group_insights = admin or moderator
// }
// 
// entity post {
// 
//     // Relation to represent the owner of the post
//     relation owner @user
//     // Relation to represent the group that the post belongs to
//     relation group @group
// 
//     // Permissions for the post entity
//     action view_post = owner or group.member
//     action edit_post = owner or group.admin
//     action delete_post = owner or group.admin
// 
//     permission group_member = group.member
// }
// 
// entity comment {
// 
//     // Relation to represent the owner of the comment
//     relation owner @user
// 
//     // Relation to represent the post that the comment belongs to
//     relation post @post
// 
//     // Permissions for the comment entity
//     action view_comment = owner or post.group_member
//     action edit_comment = owner
//     action delete_comment = owner
// }
// 
// entity like {
// 
//     // Relation to represent the owner of the like
//     relation owner @user
// 
//     // Relation to represent the post that the like belongs to
//     relation post @post
// 
//     // Permissions for the like entity
//     action like_post = owner or post.group_member
//     action unlike_post = owner or post.group_member
// }
// 
// entity poll {
// 
//     // Relation to represent the owner of the poll
//     relation owner @user
// 
//     // Relation to represent the group that the poll belongs to
//     relation group @group
// 
//     // Permissions for the poll entity
//     action create_poll = owner or group.admin
//     action view_poll = owner or group.member
//     action edit_poll = owner or group.admin
//     action delete_poll = owner or group.admin
// }
// 
// entity file {
// 
//     // Relation to represent the owner of the file
//     relation owner @user
// 
//     // Relation to represent the group that the file belongs to
//     relation group @group
// 
//     // Permissions for the file entity
//     action upload_file = owner or group.member
//     action view_file = owner or group.member
//     action delete_file = owner or group.admin
// }
// 
// entity event {
// 
//     // Relation to represent the owner of the event
//     relation owner @user
//     // Relation to represent the group that the event belongs to
//     relation group @group
//     
//     // Permissions for the event entity
//     action create_event = owner or group.admin
//     action view_event = owner or group.member
//     action edit_event = owner or group.admin
//     action delete_event = owner or group.admin
//     action RSVP_to_event = owner or group.member
// }
//-----------------------------------------------------------------------------

