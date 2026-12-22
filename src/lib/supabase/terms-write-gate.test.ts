import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import { termsWriteGate } from "@/lib/supabase/terms-write-gate";

const REST = "http://127.0.0.1:54321/rest/v1/";

function gate(hasAccepted: () => Promise<boolean>) {
  const send = vi.fn(async () => new Response("{}"));
  return { send, gated: termsWriteGate(hasAccepted, send) };
}

describe("termsWriteGate", () => {
  it.each([
    ["POST", "rpc/apply_completion_change"],
    ["POST", "live_workouts"],
    ["PATCH", "profiles?user_id=eq.1"],
    ["DELETE", "goals?id=eq.1"],
    ["POST", "rpc/a_function_added_later"],
  ])("refuses %s %s without the consents", async (method, path) => {
    const { send, gated } = gate(async () => false);
    const response = await gated(REST + path, { method });
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ code: "PT403" });
    expect(send).not.toHaveBeenCalled();
  });

  it("refuses a write when the consents cannot be read", async () => {
    const { send, gated } = gate(async () => {
      throw new Error("offline");
    });
    expect((await gated(REST + "goals", { method: "POST" })).status).toBe(403);
    expect(send).not.toHaveBeenCalled();
  });

  it("reads the method and address of a Request too", async () => {
    const { send, gated } = gate(async () => false);
    const request = new Request(REST + "goals", { method: "POST" });
    expect((await gated(request)).status).toBe(403);
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    ["a read", "GET", REST + "goals"],
    ["the plan's read function", "POST", REST + "rpc/get_rolling_plan_slice"],
    ["the decisions themselves", "POST", REST + "consent_decisions"],
    ["signing out", "POST", "http://127.0.0.1:54321/auth/v1/logout"],
  ])("lets %s through unasked", async (_case, method, url) => {
    const hasAccepted = vi.fn(async () => false);
    const { send, gated } = gate(hasAccepted);
    expect((await gated(url, { method })).status).toBe(200);
    expect(send).toHaveBeenCalledTimes(1);
    expect(hasAccepted).not.toHaveBeenCalled();
  });

  it("remembers a yes, and asks again after a no", async () => {
    const hasAccepted = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    const { send, gated } = gate(hasAccepted);
    const write = () => gated(REST + "goals", { method: "POST" });
    expect((await write()).status).toBe(403);
    expect((await write()).status).toBe(200);
    expect((await write()).status).toBe(200);
    expect(hasAccepted).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("reaches a caller of the real client as a database error", async () => {
    const { send, gated } = gate(async () => false);
    const client = createClient("http://127.0.0.1:54321", "test-key", {
      auth: { persistSession: false },
      global: { fetch: gated },
    });
    const written = await client.from("goals").insert({ title: "Row" });
    expect(written.error).toMatchObject({ code: "PT403" });
    const called = await client.rpc("apply_completion_change", {});
    expect(called.error).toMatchObject({ code: "PT403" });
    expect(send).not.toHaveBeenCalled();
  });
});
