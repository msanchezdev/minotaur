//-----------------------------------------------------------------------------
// Example 6: Google Docs Simplified
// https://play.permify.co/?s=google-docs-simplified
//----------------------------------------------------------------------------
// entity user {}
//
// entity organization {
//     relation group @group
//     relation document @document
//     relation administrator @user @group#direct_member @group#manager
//     relation direct_member @user
// 
//     permission admin = administrator
//     permission member = direct_member or administrator or group.member
// }
// 
// entity group {
//     relation manager @user @group#direct_member @group#manager
//     relation direct_member @user @group#direct_member @group#manager
// 
//     permission member = direct_member or manager
// }
// 
// entity document {
//     relation org @organization
// 
//     relation viewer  @user  @group#direct_member @group#manager
//     relation manager @user @group#direct_member @group#manager
// 
//     action edit = manager or org.admin
//     action view = viewer or manager or org.admin
// }
//-----------------------------------------------------------------------------
