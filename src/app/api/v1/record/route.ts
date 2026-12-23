import { deleteLogTarget } from "@/app/home/log/delete-log-target";
import {
  toCompletionView,
  toPlannedView,
} from "@/app/home/progress/completion-view";
import { createCompletionLog } from "@/server/repositories/completion-log-repository";
import { forAppUser, refuse } from "../respond";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * One log beside the plan it answered, and what deleting it would take with
 * it. One that is gone and one that is somebody else's are the same answer.
 */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return refuse("invalid");
  return await forAppUser(request, async () => {
    const completion = await (
      await createCompletionLog()
    ).get(id.toLowerCase());
    return Response.json(
      completion === null
        ? { completion: null }
        : {
            completion: toCompletionView(completion),
            planned: toPlannedView(completion),
            deletes: deleteLogTarget(completion),
          },
    );
  });
}
