import { v } from "convex/values";
import { api } from "./_generated/api";
import { action, mutation, query } from "./_generated/server";

// Mutation to create a telemetry record
export const create = mutation({
  args: {
    chatId: v.id("chats"),
    userId: v.id("users"),
    timestamp: v.number(),
    type: v.union(v.literal("chat_completion"), v.literal("tool_call")),
    model: v.string(),
    provider: v.optional(v.string()),
    question: v.optional(v.string()),
    systemPrompt: v.optional(v.string()),
    promptTokens: v.optional(v.number()),
    completionTokens: v.optional(v.number()),
    totalTokens: v.optional(v.number()),
    costUSD: v.optional(v.number()),
    durationMs: v.optional(v.number()),
    toolsCalled: v.optional(v.array(v.string())),
    toolCallCount: v.optional(v.number()),
    stepCount: v.optional(v.number()),
    finishReason: v.optional(v.string()),
    hasError: v.optional(v.boolean()),
    errorMessage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("telemetry", args);
  },
});

// Query to get telemetry for a specific chat
export const getByChatId = query({
  args: { chatId: v.id("chats") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("telemetry")
      .withIndex("by_chat_id", (q) => q.eq("chatId", args.chatId))
      .order("desc")
      .collect();
  },
});

// Query to get telemetry for a specific user
export const getByUserId = query({
  args: {
    userId: v.id("users"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const query = ctx.db
      .query("telemetry")
      .withIndex("by_user_id", (q) => q.eq("userId", args.userId))
      .order("desc");

    if (args.limit) {
      return await query.take(args.limit);
    }

    return await query.collect();
  },
});

// Query to get telemetry stats for a chat
export const getChatStats = query({
  args: { chatId: v.id("chats") },
  handler: async (ctx, args) => {
    const records = await ctx.db
      .query("telemetry")
      .withIndex("by_chat_id", (q) => q.eq("chatId", args.chatId))
      .collect();

    const totalTokens = records.reduce(
      (sum, r) => sum + (r.totalTokens || 0),
      0
    );
    const totalCost = records.reduce((sum, r) => sum + (r.costUSD || 0), 0);
    const totalDuration = records.reduce(
      (sum, r) => sum + (r.durationMs || 0),
      0
    );
    const totalToolCalls = records.reduce(
      (sum, r) => sum + (r.toolCallCount || 0),
      0
    );

    return {
      totalRecords: records.length,
      totalTokens,
      totalCost,
      totalDurationMs: totalDuration,
      averageDurationMs:
        records.length > 0 ? totalDuration / records.length : 0,
      totalToolCalls,
      records: records.map((r) => ({
        timestamp: r.timestamp,
        model: r.model,
        tokens: r.totalTokens || 0,
        cost: r.costUSD || 0,
        duration: r.durationMs || 0,
        toolsCalled: r.toolsCalled || [],
      })),
    };
  },
});

// Query to get telemetry stats for a user
export const getUserStats = query({
  args: { userId: v.optional(v.id("users")) },
  handler: async (ctx, args) => {
    let records;

    if (args.userId) {
      const userId = args.userId;
      records = await ctx.db
        .query("telemetry")
        .withIndex("by_user_id", (q) => q.eq("userId", userId))
        .collect();
    } else {
      // If no userId provided, get all records
      records = await ctx.db.query("telemetry").collect();
    }

    const totalTokens = records.reduce(
      (sum, r) => sum + (r.totalTokens || 0),
      0
    );
    const totalCost = records.reduce((sum, r) => sum + (r.costUSD || 0), 0);
    const totalDuration = records.reduce(
      (sum, r) => sum + (r.durationMs || 0),
      0
    );
    const totalToolCalls = records.reduce(
      (sum, r) => sum + (r.toolCallCount || 0),
      0
    );

    // Group by model
    const modelUsage: Record<
      string,
      { count: number; tokens: number; cost: number }
    > = {};
    records.forEach((r) => {
      if (!modelUsage[r.model]) {
        modelUsage[r.model] = { count: 0, tokens: 0, cost: 0 };
      }
      modelUsage[r.model].count++;
      modelUsage[r.model].tokens += r.totalTokens || 0;
      modelUsage[r.model].cost += r.costUSD || 0;
    });

    return {
      totalRecords: records.length,
      totalTokens,
      totalCost,
      totalDurationMs: totalDuration,
      averageDurationMs:
        records.length > 0 ? totalDuration / records.length : 0,
      totalToolCalls,
      modelUsage,
    };
  },
});

// Query to get recent telemetry with pagination
export const getRecent = query({
  args: {
    limit: v.optional(v.number()),
    userId: v.optional(v.id("users")),
  },
  handler: async (ctx, args) => {
    const limit = args.limit || 50;

    if (args.userId) {
      const userId = args.userId;
      return await ctx.db
        .query("telemetry")
        .withIndex("by_user_id", (q) => q.eq("userId", userId))
        .order("desc")
        .take(limit);
    }

    return await ctx.db
      .query("telemetry")
      .withIndex("by_timestamp")
      .order("desc")
      .take(limit);
  },
});

// Query to get telemetry in a date range
export const getByDateRange = query({
  args: {
    userId: v.id("users"),
    startTimestamp: v.number(),
    endTimestamp: v.number(),
  },
  handler: async (ctx, args) => {
    const records = await ctx.db
      .query("telemetry")
      .withIndex("by_user_timestamp", (q) =>
        q
          .eq("userId", args.userId)
          .gte("timestamp", args.startTimestamp)
          .lte("timestamp", args.endTimestamp)
      )
      .collect();

    return records;
  },
});

// Action to export telemetry data as CSV
export const exportToCsv: any = action({
  args: {
    userId: v.optional(v.id("users")),
    chatId: v.optional(v.id("chats")),
  },
  handler: async (
    ctx,
    args
  ): Promise<{
    csv: string;
    filename: string;
    recordCount: number;
  }> => {
    let records: any[];

    if (args.chatId) {
      records = await ctx.runQuery(api.telemetry.getByChatId, {
        chatId: args.chatId,
      });
    } else if (args.userId) {
      records = await ctx.runQuery(api.telemetry.getByUserId, {
        userId: args.userId,
      });
    } else {
      records = await ctx.runQuery(api.telemetry.getRecent, { limit: 1000 });
    }

    // Convert to CSV format
    const headers: string = [
      "Timestamp",
      "Chat ID",
      "User ID",
      "Type",
      "Model",
      "Provider",
      "Question",
      "Prompt Tokens",
      "Completion Tokens",
      "Total Tokens",
      "Cost (USD)",
      "Duration (ms)",
      "Tools Called",
      "Tool Call Count",
      "Step Count",
      "Finish Reason",
      "Has Error",
      "Error Message",
    ].join(",");

    const rows: string[] = records.map((record: any) => {
      return [
        new Date(record.timestamp).toISOString(),
        record.chatId,
        record.userId,
        record.type,
        record.model,
        record.provider || "",
        `"${(record.question || "").replace(/"/g, '""')}"`,
        record.promptTokens || 0,
        record.completionTokens || 0,
        record.totalTokens || 0,
        record.costUSD || 0,
        record.durationMs || 0,
        `"${(record.toolsCalled || []).join(", ")}"`,
        record.toolCallCount || 0,
        record.stepCount || 0,
        record.finishReason || "",
        record.hasError || false,
        `"${(record.errorMessage || "").replace(/"/g, '""')}"`,
      ].join(",");
    });

    const csv: string = [headers, ...rows].join("\n");

    return {
      csv,
      filename: `telemetry-export-${new Date().toISOString().split("T")[0]}.csv`,
      recordCount: records.length,
    };
  },
});
