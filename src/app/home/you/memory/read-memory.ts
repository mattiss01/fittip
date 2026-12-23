import "server-only";

import type { MemoryView } from "@/components/memory/memory-manager";
import { createMemoryRepository } from "@/server/repositories/memory-repository";

/**
 * What Memory shows, for the page and for the iPhone app. Only what the card
 * shows crosses to either: earlier versions and the version number stay on
 * the server.
 */
export async function readMemory(): Promise<{
  revision: number;
  today: string;
  items: MemoryView[];
}> {
  const { revision, today, items } = await (
    await createMemoryRepository()
  ).list();
  return {
    revision,
    today,
    items: items.map(({ history, revisionNumber, ...item }) => {
      void history;
      void revisionNumber;
      return item;
    }),
  };
}
