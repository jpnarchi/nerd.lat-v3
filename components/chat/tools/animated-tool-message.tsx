import { Loader } from "@/components/ai-elements/loader";
import { CircleCheckBig } from "lucide-react";
import { ReactNode } from "react";
import { useAnimatedText } from "@/hooks/use-animated-text";
import { motion } from "framer-motion";

export function AnimatedToolMessage({
    icon,
    message,
    isLoading,
    animatedMessages,
}: {
    icon: ReactNode,
    message: string,
    isLoading: boolean,
    animatedMessages?: string[],
}) {
    const { currentMessage, isVisible } = useAnimatedText({
        messages: animatedMessages || [message],
        interval: 5000,
        isActive: isLoading && animatedMessages && animatedMessages.length > 1
    });

    const displayMessage = animatedMessages && animatedMessages.length > 1 && isLoading
        ? currentMessage
        : message;

    return (
        <div className="flex flex-col gap-2 w-full mb-1">
            <div className="flex gap-4 items-center bg-background border rounded-md px-4 py-3 ml-8 justify-between text-sm">
                <div className="flex gap-3 items-center">
                    {icon}
                    <motion.span
                        key={displayMessage}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{
                            opacity: isVisible ? 1 : 0,
                            y: isVisible ? 0 : -10
                        }}
                        transition={{
                            duration: 0.3,
                            ease: "easeInOut"
                        }}
                    >
                        {displayMessage}
                    </motion.span>
                </div>
                {isLoading && (<Loader />)}
                {!isLoading && (
                    <CircleCheckBig className="size-4 text-green-500" />
                )}
            </div>
            <div className="flex flex-row items-center gap-2 text-xs text-muted-foreground italic ml-8">
                <p>Esto puede tardar unos minutos...</p>
            </div>
        </div>
    )
}
