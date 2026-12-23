import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAppUserClient } from "@/lib/supabase/app-user-client";

describe("createAppUserClient", () => {
  const send = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    void input;
    void init;
    return Response.json([], { status: 200 });
  });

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

  it("reads as the person the token names", async () => {
    const { error } = await createAppUserClient("a.b.c")
      .from("profiles")
      .select("user_id");
    expect(error).toBeNull();
    const headers = new Headers(send.mock.calls[0]?.[1]?.headers);
    expect(headers.get("authorization")).toBe("Bearer a.b.c");
  });

  it("refuses a write from someone whose consents do not stand", async () => {
    const { error } = await createAppUserClient("a.b.c").rpc("set_sports", {
      p_names: [],
    });
    expect(error).toMatchObject({ code: "PT428" });
    expect(send).not.toHaveBeenCalled();
  });
});
