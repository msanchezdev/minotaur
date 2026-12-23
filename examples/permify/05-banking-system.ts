//-----------------------------------------------------------------------------
// Example 5: Banking System
// https://play.permify.co/?s=banking-system
// Adapted from Permify (Apache-2.0) and changed; see NOTICE.
//-----------------------------------------------------------------------------
// entity user {}
//
// entity account {
//     relation owner @user
//     attribute balance integer
//     permission withdraw = check_balance(balance) and owner
// }
//
// rule check_balance(balance integer) {
//     (balance >= context.data.amount) && (context.data.amount <= 5000)
// }
//-----------------------------------------------------------------------------

import { entity, fn, policies, t } from "@mntr/core";

export const User = entity("user");

export const Account = entity("account", {
  attributes: {
    balance: t.number(),
  },
  relations: {
    owner: User,
  },
});

// Entities are params now; the function reads `balance` off the account it's
// handed and takes the request `amount` as a plain value.
const checkBalance = fn.define({
  name: "check_balance",
  params: { account: Account, amount: t.number() },
  body: ({ account, amount }) => account.balance.gte(amount).and(amount.lte(5000)),
});

export default policies()
  .allow(User, "create", Account)
  .allow(User, "withdraw", Account, {
    data: { amount: t.number() },
    if: (_, acc, { data }) =>
      checkBalance({ account: acc, amount: data.amount }).and(acc.owner),
  });
