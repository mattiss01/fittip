import { readGoals } from "@/app/home/you/goals/read-goals";
import { forAppUser } from "../respond";

/** Goals, and what the coach suggested that is still undecided. */
export async function GET(request: Request) {
  return await forAppUser(request, async () =>
    Response.json(await readGoals()),
  );
}
