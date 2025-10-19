"use client";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { formatCost, formatTokens } from "@/lib/ai-costs";
import { useQuery } from "convex/react";

export function ChatTelemetry({ chatId }: { chatId: Id<"chats"> }) {
  const chatStats = useQuery(api.telemetry.getChatStats, { chatId });
  const chatTelemetry = useQuery(api.telemetry.getByChatId, { chatId });

  if (chatStats === undefined || chatTelemetry === undefined) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-20" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-6 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs">Total Runs</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{chatStats.totalRecords}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs">Total Tokens</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">
              {formatTokens(chatStats.totalTokens)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs">Total Cost</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">
              {formatCost(chatStats.totalCost)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs">Tool Calls</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{chatStats.totalToolCalls}</div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Runs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Run History</CardTitle>
          <CardDescription>
            Detailed breakdown of each agent run
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {chatStats.records.map((run, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
              >
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-xs text-muted-foreground">
                      {new Date(run.timestamp).toLocaleTimeString()}
                    </p>
                    <Badge variant="outline" className="text-xs">
                      {run.model}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{formatTokens(run.tokens)} tokens</span>
                    <span>•</span>
                    <span>{(run.duration / 1000).toFixed(1)}s</span>
                    {run.toolsCalled && run.toolsCalled.length > 0 && (
                      <>
                        <span>•</span>
                        <span>{run.toolsCalled.length} tools</span>
                      </>
                    )}
                  </div>
                  {run.toolsCalled && run.toolsCalled.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {run.toolsCalled.map((tool, toolIdx) => (
                        <Badge
                          key={toolIdx}
                          variant="secondary"
                          className="text-xs"
                        >
                          {tool}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
                <div className="text-right ml-4">
                  <p className="text-sm font-semibold">
                    {formatCost(run.cost)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
