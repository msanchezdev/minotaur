//-----------------------------------------------------------------------------
// Example 5: Banking System
// https://play.permify.co/?s=banking-system
//----------------------------------------------------------------------------
// entity user {}
//
// entity account {
//
//     // Defines a relation where an account has an owner of type 'user'.
//     relation owner @user
//
//     // Attribute to store the balance information of the account.
//     attribute balance integer
//
//     // Permission to withdraw from an account.
//     // A user can withdraw from an account if the requested amount is less than or equal to the current balance,
//     // the requested amount is less than or equal to 5000, and the user is the owner of the account.
//     permission withdraw = check_balance(balance) and owner
// }
//
// // Rule to verify if a withdrawal is possible.
// // The withdrawal is allowed if the current balance can cover the requested amount,
// // and if the requested amount doesn't exceed a limit of 5000.
// rule check_balance(balance integer) {
//     (balance >= context.data.amount) && (context.data.amount <= 5000)
// }
//----------------------------------------------------------------------------

import { entity } from "../../src/entity";
import { policies } from "../../src/policies";
import { t } from "../../src";

export const User = entity("user");
export const Account = entity("account", {
  attributes: {
    balance: t.number(),
  },
  relations: {
    owner: User,
  },
});

export default policies().allow(User, "withdraw", Account, {
  data: {
    amount: t.number(),
  },
  if: (_, acc, { data }) =>
    acc.owner.and(acc.balance.gte(data.amount).and(data.amount.lte(5000))),
});

// export default policies().allow(User, "withdraw", Account, {
//   data: {
//     amount: attr.number(),
//   },
//   if: (_, acc, { data }) =>
//     acc.owner.and(acc.balance.gte(data.amount).and(data.amount.lte(5000))),
// });
