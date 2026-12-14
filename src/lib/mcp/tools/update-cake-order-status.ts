import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { cakeOrderStatusSchema } from "../../cake-order-status";

export default defineTool({
  name: "update_cake_order_status",
  title: "Update cake order status",
  description:
    "Update a cake quote request to pending, reviewed, confirmed, completed, or cancelled, subject to the signed-in administrator's permissions.",
  inputSchema: {
    id: z.string().uuid().describe("The cake order id (uuid)."),
    status: cakeOrderStatusSchema.describe("The new status value from the Admin dashboard."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ id, status }, ctx) => {
    if (!ctx.isAuthenticated()) {
      return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    }
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("cake_orders")
      .update({ status })
      .eq("id", id)
      .select("id, customer_name, status, updated_at");
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    if (!data?.length) {
      return { content: [{ type: "text", text: `No order updated for id ${id}` }], isError: true };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(data[0], null, 2) }],
      structuredContent: { order: data[0] },
    };
  },
});
