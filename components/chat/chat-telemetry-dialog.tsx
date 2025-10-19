"use client";

import { ChatTelemetry } from "@/components/admin/chat-telemetry";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useQuery } from "convex/react";
import { BarChart3 } from "lucide-react";
import { useState } from "react";

export function ChatTelemetryDialog({ chatId }: { chatId: Id<"chats"> }) {
  const [open, setOpen] = useState(false);
  const isAdmin = useQuery(api.users.isAdmin);

  // Only show for admin users
  if (!isAdmin) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <BarChart3 className="h-4 w-4" />
          <span className="hidden sm:inline">Telemetría</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Telemetría del Chat</DialogTitle>
          <DialogDescription>
            Métricas de uso de IA, tokens y costos para este chat
          </DialogDescription>
        </DialogHeader>
        <ChatTelemetry chatId={chatId} />
      </DialogContent>
    </Dialog>
  );
}
