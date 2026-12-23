import { readMemory } from "@/app/home/you/memory/read-memory";
import { forAppUser } from "../respond";

/** Everything FitTip remembers about the person, whatever its status. */
export async function GET(request: Request) {
  return await forAppUser(request, async () =>
    Response.json(await readMemory()),
  );
}
