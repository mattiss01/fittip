import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [], set: () => undefined }),
}));

import { createServerUserClient } from "@/lib/supabase/server-user-client";

describe("createServerUserClient before the consents", () => {
  const send = vi.fn(async () => Response.json([], { status: 201 }));

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    vi.stubGlobal("fetch", send);
  });

  afterEach(() => {
    send.mockClear();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("refuses a write from someone whose consents do not stand", async () => {
    const client = await createServerUserClient();
    const { error } = await client.rpc("set_sports", { p_names: [] });
    expect(error).toMatchObject({ code: "PT403" });
    expect(send).not.toHaveBeenCalled();
  });

  it("leaves the auth routes' client unchecked", async () => {
    const client = await createServerUserClient(new NextResponse());
    const { error } = await client.rpc("set_sports", { p_names: [] });
    expect(error).toBeNull();
    expect(send).toHaveBeenCalledTimes(1);
  });
});
