import { AlertTriangle, CircleCheckBig, CircleX } from "lucide-react";
import { ReactNode } from "react";

export function ResultToolMessage({
    icon,
    message,
    success,
    error = null,
}: {
    icon: ReactNode,
    message: string,
    success: boolean,
    error?: string | null | undefined,
}) {
    return (
        <div className="flex flex-col gap-2 w-full mb-1">
            <div className="flex gap-4 items-center bg-background border rounded-md px-4 py-3 mb-1 ml-8 justify-between text-sm">
                <div className="flex gap-3 items-center">
                    {icon}
                    {message}
                </div>
                {success && (
                    <CircleCheckBig className="size-4 text-green-500" />
                )}
                {!success && (
                    <CircleX className="size-4 text-red-500" />
                )}
            </div>
            {error && (
                <div className="flex flex-row items-center gap-2 text-xs text-red-500 italic ml-8">
                    <AlertTriangle className="size-4 text-red-500" />
                    <p>{error}</p>
                </div>
            )}
        </div>
    )
}