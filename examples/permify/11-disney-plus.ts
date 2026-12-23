//-----------------------------------------------------------------------------
// Example 11: Disney Plus
// https://play.permify.co/?s=disney-plus
// Adapted from Permify (Apache-2.0) and changed; see NOTICE.
//-----------------------------------------------------------------------------
// entity account {
//     relation owner @user
//     action create_profile = owner
// }
// entity profile {
//     relation owner @account
//     action edit = owner
//     action delete = owner
//     action create_watchlist = owner
// }
// entity watchlist {
//     relation owner @profile
//     action edit = owner
//     action delete = owner
//     action remove_content = owner
// }
// entity content {
//     relation watchlist @watchlist
//     relation user @profile
//     attribute age_rating integer
//     attribute allowed_region string[]
//     action view = check_age(age_rating) and check_region(allowed_region)
//     action add_watchlist = user
// }
// rule check_age(age_rating integer)         { context.data.age >= age_rating }
// rule check_region(allowed_region string[]) { context.data.region in allowed_region }
//-----------------------------------------------------------------------------

import { entity, fn, policies, t } from "@mntr/core";

export const User = entity("user");

export const Account = entity("account", {
  relations: { owner: User },
});

export const Profile = entity("profile", {
  relations: { owner: Account },
});

export const Watchlist = entity("watchlist", {
  relations: { owner: Profile },
});

export const Content = entity("content", {
  attributes: {
    age_rating: t.number(),
    allowed_region: t.array(t.string()),
  },
  relations: {
    watchlist: Watchlist,
    user: Profile,
  },
});

const checkAge = fn.define({
  name: "check_age",
  params: { content: Content, age: t.number() },
  body: ({ content, age }) => age.gte(content.age_rating),
});

const checkRegion = fn.define({
  name: "check_region",
  params: { content: Content, region: t.string() },
  body: ({ content, region }) => region.in(content.allowed_region),
});

// NOTE: Permify models the subject of `profile.edit` as the *account* (owner
// @account), not the user — so these policies' actor type varies (Account,
// Profile, …), and the policy type-checks that e.g. `profile.owner` (Account)
// matches the declared actor. Whether you want user→account→profile composition
// is a design choice (decision E).
export default policies()
  .allow(User, "create_profile", Account, { if: (_, acc) => acc.owner })
  .allow(Account, ["edit", "delete", "create_watchlist"], Profile, {
    if: (_, profile) => profile.owner,
  })
  .allow(Profile, ["edit", "delete", "remove_content"], Watchlist, {
    if: (_, wl) => wl.owner,
  })
  .allow(User, "view", Content, {
    data: { age: t.number(), region: t.string() },
    if: (_, content, { data }) =>
      checkAge({ content, age: data.age }).and(
        checkRegion({ content, region: data.region }),
      ),
  })
  .allow(Profile, "add_watchlist", Content, {
    if: (_, content) => content.user,
  });
