//-----------------------------------------------------------------------------
// Example 9: Mercury
// https://play.permify.co/?s=mercury
//-----------------------------------------------------------------------------
// entity organization {
//     relation admin @user
//     relation member @user
//     attribute admin_approval_limit integer
//     attribute member_approval_limit integer
//     attribute approval_num integer
//     action approve = admin
//     action create_account = admin
//     permission approval = (member and check_member_approval(approval_num, member_approval_limit))
//                        or (admin  and check_admin_approval(approval_num, admin_approval_limit))
// }
// entity account {
//     relation checkings @account
//     relation savings @account
//     relation owner @organization
//     attribute withdraw_limit double
//     attribute balance double
//     action withdraw = check_balance(balance) and (check_limit(withdraw_limit) or owner.approval)
// }
// rule check_balance(balance double)        { balance >= context.data.amount }
// rule check_limit(withdraw_limit double)   { withdraw_limit >= context.data.amount }
// rule check_admin_approval(approval_num integer, admin_approval_limit integer)   { approval_num >= admin_approval_limit }
// rule check_member_approval(approval_num integer, member_approval_limit integer) { approval_num >= member_approval_limit }
//-----------------------------------------------------------------------------

import { entity, fn, policies, t } from "@mntr/core";

export const User = entity("user");

export const Organization = entity("organization", {
  attributes: {
    admin_approval_limit: t.number(),
    member_approval_limit: t.number(),
    approval_num: t.number(),
  },
  relations: {
    admin: User,
    member: User,
  },
});

export const Account = entity("account", {
  attributes: {
    withdraw_limit: t.number(),
    balance: t.number(),
  },
  relations: {
    checkings: () => Account,
    savings: () => Account,
    owner: Organization,
  },
});

const checkBalance = fn.define({
  name: "check_balance",
  params: { account: Account, amount: t.number() },
  body: ({ account, amount }) => account.balance.gte(amount),
});

const checkLimit = fn.define({
  name: "check_limit",
  params: { account: Account, amount: t.number() },
  body: ({ account, amount }) => account.withdraw_limit.gte(amount),
});

const checkAdminApproval = fn.define({
  name: "check_admin_approval",
  params: { org: Organization },
  body: ({ org }) => org.approval_num.gte(org.admin_approval_limit),
});

const checkMemberApproval = fn.define({
  name: "check_member_approval",
  params: { org: Organization },
  body: ({ org }) => org.approval_num.gte(org.member_approval_limit),
});

export default policies()
  .allow(User, ["approve", "create_account"], Organization, {
    if: (_, org) => org.admin,
  })
  // `approval` is not a user-facing action — it's a *composable permission*
  // referenced by `account.withdraw`. It reads "the actor carries approval
  // authority on this org": a member within the member limit, or an admin
  // within the admin limit. See the open question in chat re: whether these
  // building-block permissions deserve their own keyword vs. plain `allow`.
  .allow(User, "approval", Organization, {
    if: (_, org) =>
      org.member
        .and(checkMemberApproval({ org }))
        .or(org.admin.and(checkAdminApproval({ org }))),
  })
  .allow(User, "withdraw", Account, {
    data: { amount: t.number() },
    if: (_, acc, { data }) =>
      checkBalance({ account: acc, amount: data.amount }).and(
        // `acc.owner.can('approval')` → does the actor carry approval authority
        // on the owning org? Consistent with #10's `post.account.can('view')`.
        checkLimit({ account: acc, amount: data.amount }).or(
          acc.owner.can("approval"),
        ),
      ),
  });
