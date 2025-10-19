"use client";

import { ChatTelemetryDialog } from "@/components/chat/chat-telemetry-dialog";
import { UserNav } from "@/components/global/user-nav";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Id } from "@/convex/_generated/dataModel";
import { useAuth } from "@clerk/nextjs";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "../ui/button";

export function ChatHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const { isSignedIn } = useAuth();

  // Extract chat ID from pathname if on chat page
  const chatId = pathname?.match(/\/chat\/([^/]+)/)?.[1] as
    | Id<"chats">
    | undefined;

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 px-4 justify-between">
      <div className="flex items-center gap-2">
        {isSignedIn && <SidebarTrigger className="-ml-1" />}
        <div
          className="flex items-center gap-2 cursor-pointer"
          onClick={() => router.push("/")}
        >
          <h1 className="font-bold bg-gradient-to-r from-emerald-500 to-lime-500 bg-clip-text text-transparent italic">
            Nerd.lat
          </h1>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {isSignedIn && chatId && <ChatTelemetryDialog chatId={chatId} />}
        {!isSignedIn && (
          <Button
            className="cursor-pointer"
            variant="default"
            size="sm"
            onClick={() => router.push("/sign-in")}
          >
            Empezar
          </Button>
        )}
        {isSignedIn && <UserNav />}
      </div>
    </header>
  );
}
