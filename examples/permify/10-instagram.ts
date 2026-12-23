//-----------------------------------------------------------------------------
// Example 10: Instagram
// https://play.permify.co/?s=instagram
// Adapted from Permify (Apache-2.0) and changed; see NOTICE.
//-----------------------------------------------------------------------------
// entity account {
//     relation owner @user
//     relation following @user
//     relation follower @user
//     attribute public boolean
//     action view = (owner or follower) or public
// }
// entity post {
//     relation account @account
//     attribute restricted boolean
//     action view    = account.view
//     action comment = account.following not restricted
//     action like    = account.following not restricted
// }
//-----------------------------------------------------------------------------

import { entity, policies, t } from "@mntr/core";

export const User = entity("user");

export const Account = entity("account", {
  attributes: {
    public: t.boolean(),
  },
  relations: {
    owner: User,
    following: User,
    follower: User,
  },
});

export const Post = entity("post", {
  attributes: {
    restricted: t.boolean(),
  },
  relations: {
    account: Account,
  },
});

export default policies()
  // `acc.public` is a boolean attribute used directly as a condition.
  .allow(User, "view", Account, {
    if: (_, acc) => acc.owner.or(acc.follower).or(acc.public),
  })
  // `view` is an action a user performs on the linked account, so `.can`.
  .allow(User, "view", Post, {
    if: (_, post) => post.account.can("view"),
  })
  // `account.following not restricted` → following.and(restricted.not())
  // (`following` is a relation, so it dots; `restricted` is an attribute.)
  // A post must say `restricted: false`: if it was never set, this doesn't grant.
  .allow(User, ["comment", "like"], Post, {
    if: (_, post) => post.account.following.and(post.restricted.not()),
  });
