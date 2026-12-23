//-----------------------------------------------------------------------------
// Example 8: Notion
// https://play.permify.co/?s=notion
// Adapted from Permify (Apache-2.0) and changed; see NOTICE.
//-----------------------------------------------------------------------------
// workspace: relations owner/member/guest/bot/admin @user
//            permission read  = member or guest or bot or admin
//            permission write = owner or admin   (+ create_page/invite_member/…)
// page:      relation reader @user @workspace#member @workspace#guest
//            permission read  = reader or workspace.read
//            permission write = writer or workspace.write
// database:  permission read  = viewer or workspace.read
//            permission write/create/delete = editor or workspace.write
// block:     relation commenter @user @page#reader
//            permission read    = database.read or commenter
//            permission write   = editor or database.write
//            permission comment = commenter
// comment:   permission read = block.read ; permission write = author
// template / integration: workspace.read|write variants
// (full schema: https://play.permify.co/?s=notion)
//-----------------------------------------------------------------------------

import { entity, policies } from "@mntr/core";

export const User = entity("user");

export const Workspace = entity("workspace", {
  relations: {
    owner: User,
    member: User,
    guest: User,
    bot: User,
    admin: User,
  },
});

// `@workspace#member` / `@workspace#guest` are userset targets → Workspace.member / .guest
export const Page = entity("page", {
  relations: {
    workspace: Workspace,
    writer: User,
    reader: [User, Workspace.member, Workspace.guest],
  },
});

export const Database = entity("database", {
  relations: {
    workspace: Workspace,
    editor: User,
    viewer: [User, Workspace.member, Workspace.guest],
  },
});

export const Block = entity("block", {
  relations: {
    page: Page,
    database: Database,
    editor: User,
    commenter: [User, Page.reader],
  },
});

export const Comment = entity("comment", {
  relations: {
    block: Block,
    author: User,
  },
});

export const Template = entity("template", {
  relations: {
    workspace: Workspace,
    creator: User,
    viewer: [User, Workspace.member, Workspace.guest],
  },
});

export const Integration = entity("integration", {
  relations: {
    workspace: Workspace,
    owner: User,
  },
});

// Deepest cross-entity chaining in the set: comment.read → block.read →
// database.read → workspace.read (three `.can` hops). Good stress test for the
// engine's recursion + cycle handling.
export default policies()
  // workspace
  .allow(User, "create_page", Workspace, {
    if: (_, ws) => ws.owner.or(ws.member).or(ws.admin),
  })
  .allow(User, "invite_member", Workspace, {
    if: (_, ws) => ws.owner.or(ws.admin),
  })
  .allow(User, "view_workspace", Workspace, {
    if: (_, ws) => ws.owner.or(ws.member).or(ws.guest).or(ws.bot),
  })
  .allow(User, "manage_workspace", Workspace, {
    if: (_, ws) => ws.owner.or(ws.admin),
  })
  .allow(User, "read", Workspace, {
    if: (_, ws) => ws.member.or(ws.guest).or(ws.bot).or(ws.admin),
  })
  .allow(User, "write", Workspace, {
    if: (_, ws) => ws.owner.or(ws.admin),
  })
  // page
  .allow(User, "read", Page, {
    if: (_, page) => page.reader.or(page.workspace.can("read")),
  })
  .allow(User, "write", Page, {
    if: (_, page) => page.writer.or(page.workspace.can("write")),
  })
  // database
  .allow(User, "read", Database, {
    if: (_, db) => db.viewer.or(db.workspace.can("read")),
  })
  .allow(User, ["write", "create", "delete"], Database, {
    if: (_, db) => db.editor.or(db.workspace.can("write")),
  })
  // block
  .allow(User, "read", Block, {
    if: (_, block) => block.database.can("read").or(block.commenter),
  })
  .allow(User, "write", Block, {
    if: (_, block) => block.editor.or(block.database.can("write")),
  })
  .allow(User, "comment", Block, {
    if: (_, block) => block.commenter,
  })
  // comment
  .allow(User, "read", Comment, {
    if: (_, comment) => comment.block.can("read"),
  })
  .allow(User, "write", Comment, {
    if: (_, comment) => comment.author,
  })
  // template
  .allow(User, "read", Template, {
    if: (_, tpl) => tpl.viewer.or(tpl.workspace.can("read")),
  })
  .allow(User, ["write", "create", "delete"], Template, {
    if: (_, tpl) => tpl.creator.or(tpl.workspace.can("write")),
  })
  // integration
  .allow(User, "read", Integration, {
    if: (_, int) => int.workspace.can("read"),
  })
  .allow(User, "write", Integration, {
    if: (_, int) => int.owner.or(int.workspace.can("write")),
  });
