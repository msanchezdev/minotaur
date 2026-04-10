import { attr } from "./attributes";import {
  entity,
} from "./entity";
import { allow } from "./rule";


const User = entity("User");
const Service = entity("Service");

const Folder = entity("Folder", {
  attributes: {
    items: attr.number(),
    created_at: attr.date(),
  },
  relations: {
    owner: [User, Service],
    shared_with: User,
    managed_by: Service,
    parent: () => Folder,
  },
});

const rule = allow(User)
  .to("rename", "create", "download")
  .a(Folder)
  .if(({ resource }) => resource.parent.shared_with.isActor())
  .if(({ resource }) => resource.parent.owner.isActor())
  .if(({ resource }) => resource.items.gt(0))
  .or(({ action }) => action.eq('create'))
  .finish();
console.log(rule);
