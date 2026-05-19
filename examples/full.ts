import { entity, policies, t } from "@mntr/core";
import { symMeta } from "@mntr/core/symbols";

// ============================================================================
// Actors
// ============================================================================

export const User = entity("user", {
  attributes: {
    email: t.string(),
    mfa_enabled: t.boolean(),
    trust_level: t.number(),
    created_at: t.date(),
  },
});

export const Bot = entity("bot", {
  attributes: {
    api_key_hash: t.string(),
    trust_level: t.number(),
    allowed_actions: t.string(), // comma separated
  },
});

// ============================================================================
// Organizational structure
// ============================================================================

export const Organization = entity("organization", {
  attributes: {
    name: t.string(),
    plan: t.string(), // 'free' | 'pro' | 'enterprise'
    suspended: t.boolean(),
  },
  relations: {
    admin: User,
    member: User,
  },
});

export const Team = entity("team", {
  attributes: {
    name: t.string(),
  },
  relations: {
    org: Organization,
    lead: User,
    member: User,
  },
});

// ============================================================================
// Roles — first-class role entities with polymorphic assignees
// ============================================================================

export const Role = entity("role", {
  attributes: {
    name: t.string(),
  },
  relations: {
    // Roles can be assigned to users, teams (via membership), or bots
    assignee: [User, Bot],
  },
});

// ============================================================================
// Content — Folders with self-referential parent, Documents with inheritance
// ============================================================================

export const Folder = entity("folder", {
  attributes: {
    name: t.string(),
    created_at: t.date(),
  },
  relations: {
    org: Organization,
    parent: () => Folder,
    //     owner: [User, Bot],
    //     // roles
    //     // editor: Role.assignee,
    //     // viewer: Role.assignee,
  },
});

// export const Document = entity("document", {
//   attributes: {
//     title: t.string(),
//     status: t.string(), // 'draft' | 'review' | 'published' | 'archived'
//     is_public: t.boolean(),
//     created_at: t.date(),
//     size_bytes: t.number(),
//   },
//   relations: {
//     folder: Folder,
//     owner: [User, Bot],
//     // editor: Role.assignee,
//     // viewer: Role.assignee,
//     // org_admin: Folder.parent.owner
//   },
// });

export default policies().allow(User, "view", Organization, {
  if: (_, org) => org.member.or(org.suspended),
});
