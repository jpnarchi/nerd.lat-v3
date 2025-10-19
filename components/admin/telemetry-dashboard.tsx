"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import { formatCost, formatTokens } from "@/lib/ai-costs";
import { useAction, useQuery } from "convex/react";
import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export function TelemetryDashboard({ userId }: { userId?: string }) {
  const userStats = useQuery(
    api.telemetry.getUserStats,
    userId ? { userId: userId as any } : undefined
  );
  const recentTelemetry = useQuery(api.telemetry.getRecent, {
    limit: 20,
    userId: userId as any,
  });
  const exportToCsv = useAction(api.telemetry.exportToCsv);
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const result = await exportToCsv({ userId: userId as any });

      // Create a blob and download
      const blob = new Blob([result.csv], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      toast.success(`Exported ${result.recordCount} records`);
    } catch (error) {
      console.error("Export error:", error);
      toast.error("Failed to export telemetry data");
    } finally {
      setIsExporting(false);
    }
  };

  if (userStats === undefined || recentTelemetry === undefined) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-4 w-20" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Export Button */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-lg font-semibold">AI Usage Telemetry</h2>
          <p className="text-sm text-muted-foreground">
            Track agent runs, token usage, and costs
          </p>
        </div>
        <Button onClick={handleExport} disabled={isExporting} variant="outline">
          <Download className="mr-2 h-4 w-4" />
          {isExporting ? "Exporting..." : "Export CSV"}
        </Button>
      </div>

      {/* Stats Overview */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Runs</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{userStats.totalRecords}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Tokens</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatTokens(userStats.totalTokens)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Cost</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCost(userStats.totalCost)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg Duration</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(userStats.averageDurationMs / 1000).toFixed(1)}s
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Model Usage Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Model Usage</CardTitle>
          <CardDescription>Breakdown by AI model</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Object.entries(userStats.modelUsage).map(([model, stats]) => (
              <div key={model} className="flex items-center justify-between">
                <div className="space-y-1">
                  <p className="font-medium text-sm">{model}</p>
                  <p className="text-sm text-muted-foreground">
                    {stats.count} runs • {formatTokens(stats.tokens)} tokens
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatCost(stats.cost)}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Runs */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Runs</CardTitle>
          <CardDescription>Last 20 agent runs</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentTelemetry.map((run) => (
              <div
                key={run._id}
                className="flex items-start justify-between border-b pb-3 last:border-0"
              >
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">
                      {new Date(run.timestamp).toLocaleString()}
                    </p>
                    {run.hasError && (
                      <Badge variant="destructive" className="text-xs">
                        Error
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {run.question || "No question recorded"}
                  </p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{formatTokens(run.totalTokens || 0)} tokens</span>
                    <span>•</span>
                    <span>{((run.durationMs || 0) / 1000).toFixed(1)}s</span>
                    {run.toolCallCount && run.toolCallCount > 0 && (
                      <>
                        <span>•</span>
                        <span>{run.toolCallCount} tool calls</span>
                      </>
                    )}
                  </div>
                  {run.toolsCalled && run.toolsCalled.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {run.toolsCalled.map((tool, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs">
                          {tool}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
                <div className="text-right ml-4">
                  <p className="text-sm font-semibold">
                    {run.costUSD ? formatCost(run.costUSD) : "N/A"}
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
