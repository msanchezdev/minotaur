//-----------------------------------------------------------------------------
// Example 7: Facebook Groups
// https://play.permify.co/?s=facebook-groups
// Adapted from Permify (Apache-2.0) and changed; see NOTICE.
//-----------------------------------------------------------------------------
// entity group   { relation member/admin/moderator @user; many actions }
// entity post    { relation owner @user; relation group @group
//                  action view_post = owner or group.member
//                  action edit_post/delete_post = owner or group.admin
//                  permission group_member = group.member }
// entity comment { relation owner @user; relation post @post
//                  action view_comment = owner or post.group_member
//                  action edit_comment/delete_comment = owner }
// entity like    { action like_post/unlike_post = owner or post.group_member }
// entity poll/file/event { owner or group.member|admin variants }
// (full schema: https://play.permify.co/?s=facebook-groups)
//-----------------------------------------------------------------------------

import { entity, policies } from "@mntr/core";

export const User = entity("user");

export const Group = entity("group", {
  relations: {
    member: User,
    admin: User,
    moderator: User,
  },
});

export const Post = entity("post", {
  relations: {
    owner: User,
    group: Group,
  },
});

export const Comment = entity("comment", {
  relations: {
    owner: User,
    post: Post,
  },
});

export const Like = entity("like", {
  relations: {
    owner: User,
    post: Post,
  },
});

export const Poll = entity("poll", {
  relations: {
    owner: User,
    group: Group,
  },
});

export const File = entity("file", {
  relations: {
    owner: User,
    group: Group,
  },
});

export const Event = entity("event", {
  relations: {
    owner: User,
    group: Group,
  },
});

export default policies()
  // group
  .allow(
    User,
    ["create", "join", "leave", "post_to_group", "comment_on_post"],
    Group,
    { if: (_, group) => group.member },
  )
  .allow(User, "invite_to_group", Group, { if: (_, group) => group.admin })
  .allow(
    User,
    ["remove_from_group", "edit_settings", "view_group_insights"],
    Group,
    { if: (_, group) => group.admin.or(group.moderator) },
  )
  // post
  .allow(User, "view_post", Post, {
    if: (_, post) => post.owner.or(post.group.member),
  })
  .allow(User, ["edit_post", "delete_post"], Post, {
    if: (_, post) => post.owner.or(post.group.admin),
  })
  // `permission group_member = group.member` — a building block the comment and
  // like entities reach via `post.can('group_member')`.
  .allow(User, "group_member", Post, {
    if: (_, post) => post.group.member,
  })
  // comment
  .allow(User, "view_comment", Comment, {
    if: (_, comment) => comment.owner.or(comment.post.can("group_member")),
  })
  .allow(User, ["edit_comment", "delete_comment"], Comment, {
    if: (_, comment) => comment.owner,
  })
  // like
  .allow(User, ["like_post", "unlike_post"], Like, {
    if: (_, like) => like.owner.or(like.post.can("group_member")),
  })
  // poll
  .allow(User, ["create_poll", "edit_poll", "delete_poll"], Poll, {
    if: (_, poll) => poll.owner.or(poll.group.admin),
  })
  .allow(User, "view_poll", Poll, {
    if: (_, poll) => poll.owner.or(poll.group.member),
  })
  // file
  .allow(User, ["upload_file", "view_file"], File, {
    if: (_, file) => file.owner.or(file.group.member),
  })
  .allow(User, "delete_file", File, {
    if: (_, file) => file.owner.or(file.group.admin),
  })
  // event
  .allow(User, ["create_event", "edit_event", "delete_event"], Event, {
    if: (_, event) => event.owner.or(event.group.admin),
  })
  .allow(User, ["view_event", "RSVP_to_event"], Event, {
    if: (_, event) => event.owner.or(event.group.member),
  });
