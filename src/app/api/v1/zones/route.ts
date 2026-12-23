import { forAppUser } from "../respond";

/** Every time zone by name: the phone's own JavaScript cannot list them. */
export async function GET(request: Request) {
  return await forAppUser(request, async () =>
    Response.json({
      zones: [
        ...new Set(["UTC", ...Intl.supportedValuesOf("timeZone")]),
      ].toSorted(),
    }),
  );
}
