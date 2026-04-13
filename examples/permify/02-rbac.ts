//-----------------------------------------------------------------------------
// Example 2: RBAC
// https://play.permify.co/?s=rbac
//-----------------------------------------------------------------------------
// entity user {} 
//
// entity organization {
//
//     // roles 
//     relation admin @user
//     relation member @user
//     relation manager @user
//     relation agent @user
//
//     // organization files access permissions
//     permission view_files = admin or manager or (member not agent)
//     permission delete_file = admin
//
//     // vendor files access permissions
//     permission view_vendor_files = admin or manager or agent
//     permission delete_vendor_file = agent
//
// }
//-----------------------------------------------------------------------------
