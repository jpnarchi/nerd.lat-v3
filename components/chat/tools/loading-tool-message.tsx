import { Loader } from "@/components/ai-elements/loader";
import { ReactNode } from "react";

export function LoadingToolMessage({
    icon,
    message,
}: {
    icon: ReactNode,
    message: string,
}) {
    return (
        <div className="flex gap-4 items-center bg-background border rounded-md px-4 py-3 mb-1 ml-8 justify-between text-sm">
            <div className="flex gap-3 items-center">
                {icon}
                {message}
            </div>
            <Loader />
        </div>
    )
}