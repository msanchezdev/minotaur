//-----------------------------------------------------------------------------
// Example 10: Instagram
// https://play.permify.co/?s=instagram
//----------------------------------------------------------------------------
// entity user {}
// 
// entity account {
//     // users have accounts
//     relation owner @user
//     
//     // accounts can follow other users/accounts.
//     relation following @user
// 
//     // other users/accounts can follow account.
//     relation follower @user
// 
//     // accounts can be private or public.
//     attribute public boolean
// 
//     // users can view an account if they're followers, owners, or if the account is not private.
//     action view = (owner or follower) or public
//     
// }
// 
// entity post {
//     // posts are linked with accounts.
//     relation account @account
// 
//     // comments are limited to people followed by the parent account.
//     attribute restricted boolean
// 
//     // users can view the posts, if they have access to view the linked accounts.
//     action view = account.view
// 
//     // users can comment and like on unrestricted posts or posts by owners who follow them.
//     action comment = account.following not restricted
//     action like = account.following not restricted
// }
//-----------------------------------------------------------------------------

