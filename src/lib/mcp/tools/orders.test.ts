import { describe, expect, it, vi, beforeEach } from "vitest";
vi.mock("@lovable.dev/mcp-js", () => ({ defineTool: (tool: unknown) => tool }));
const { factory, query } = vi.hoisted(() => ({ factory: vi.fn(), query: { from: vi.fn(), select: vi.fn(), eq: vi.fn(), update: vi.fn(), order: vi.fn(), limit: vi.fn(), maybeSingle: vi.fn() } }));
vi.mock("../supabase", () => ({ supabaseForUser: factory }));
import list from "./list-cake-orders";
import get from "./get-cake-order";
import update from "./update-cake-order-status";
import { cakeOrderStatusSchema } from "../../cake-order-status";
const context = (authenticated: boolean) => ({ isAuthenticated: () => authenticated });
// The SDK validates Zod before invoking handlers; use its actual schemas here.
const invoke = (tool: unknown, args: object, authenticated = true): Promise<{ isError?: boolean; structuredContent?: unknown }> => (tool as { handler: (args: object, ctx: unknown) => Promise<{ isError?: boolean; structuredContent?: unknown }> }).handler(args, context(authenticated));
beforeEach(() => {
  vi.clearAllMocks();
  factory.mockReturnValue(query);
  for (const fn of Object.values(query)) fn.mockReturnValue(query);
});
describe("Cake request MCP boundaries", () => {
  it.each([list, get, update])("rejects unauthenticated calls without querying data", async tool => {
    expect((await invoke(tool, {}, false)).isError).toBe(true);
    expect(factory).not.toHaveBeenCalled();
  });
  it("allows exactly the dashboard status choices", () => {
    expect(cakeOrderStatusSchema.options).toEqual(["pending", "reviewed", "confirmed", "completed", "cancelled"]);
    expect(cakeOrderStatusSchema.safeParse("consultation_booked").success).toBe(false);
  });
  it("bounds list results between 1 and 100", () => {
    const schema = (list as unknown as { inputSchema: typeof list.inputSchema }).inputSchema.limit;
    expect(schema.safeParse(1).success).toBe(true);
    expect(schema.safeParse(100).success).toBe(true);
    expect(schema.safeParse(101).success).toBe(false);
    expect(schema.safeParse(0).success).toBe(false);
  });
  it("reports a denied update instead of success", async () => {
    query.select.mockResolvedValue({ data: null, error: { message: "Permission denied" } });
    expect((await invoke(update, { id: "ca14a0ce-9959-4cd0-9917-2b053a1ed1fb", status: "reviewed" })).isError).toBe(true);
  });
  it("reports an inaccessible request instead of success", async () => {
    query.select.mockResolvedValue({ data: [], error: null });
    expect((await invoke(update, { id: "ca14a0ce-9959-4cd0-9917-2b053a1ed1fb", status: "reviewed" })).isError).toBe(true);
  });
  it("returns the status read back from the update", async () => {
    const rows = [{ id: "ca14a0ce-9959-4cd0-9917-2b053a1ed1fb", status: "reviewed" }];
    query.select.mockResolvedValue({ data: rows, error: null });
    expect((await invoke(update, { id: rows[0].id, status: "reviewed" })).structuredContent).toEqual({ order: rows[0] });
    expect(query.update).toHaveBeenCalledWith({ status: "reviewed" });
  });
});
