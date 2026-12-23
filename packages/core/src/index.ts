export * from "./expr";
export * from "./datatype";
export * from "./policies";
export * from "./entity";
export * from "./error";
export * from "./id";
export * from "./schema";
export * from "./storage";
export * from "./check";
export * from "./fn";
// import { allow, policies, type ActionsFor } from "./rule";
//
// const User = entity("User");
// const Organization = entity("Organization", {
//   relations: {
//     admin: User,
//     member: User,
//   },
// });
// const Service = entity("Service");
// const Folder = entity("Folder", {
//   attributes: {
//     items: attr.number(),
//     created_at: attr.date(),
//   },
//   relations: {
//     org: Organization,
//     owner: [User, Service],
//     shared_with: User,
//     managed_by: Service,
//     parent: () => Folder,
//   },
// });
// const Document = entity("Document", {
//   relations: {
//     org: Organization,
//     parent: Folder,
//   },
// });
//
// policies([
//   allow(User)
//     .to("access")
//     .an(Organization)
//     .if((actor, org) => org.member),
//
//   allow(User)
//     .to("rename", "create", "download")
//     .a(Folder)
//     .if((actor, folder) => folder.owner.or(actor.can("access", folder.org)))
// ]);
//
// // allow(User)
// //   .to("access")
// //   .an(Organization)
// //   .if(({ actor, resource: org }) =>
// //     actor.is(org.admin).or(actor.is(org.viewer)),
// //   );
//
// allow(User)
//   .to("view")
//   .a(Document)
//   .if(({ actor, resource }) => actor.can("access", resource.org));
