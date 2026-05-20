import { runStorageConformance } from "@mntr/core/storage-conformance";
import { MemoryStorage } from "@mntr/storage-memory";

runStorageConformance("MemoryStorage", async () => new MemoryStorage());
