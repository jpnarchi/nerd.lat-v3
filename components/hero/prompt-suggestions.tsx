import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

export function PromptSuggestions({
    suggestions,
    setInput,
    handleSubmit,
    disabled = false,
    onSuggestionClick
}: {
    suggestions: string[],
    setInput: (input: string) => void,
    handleSubmit: (e: React.FormEvent<HTMLFormElement>, inputOverride?: string) => void,
    disabled?: boolean,
    onSuggestionClick?: () => void
}) {
    if (!suggestions || suggestions.length === 0) {
        return null;
    }

    return (
        <div className="flex flex-wrap justify-center items-center gap-2 px-4">
            {suggestions.map((suggestion, index) => (
                <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                >
                    <Button
                        variant="outline"
                        // size="sm"
                        disabled={disabled}
                        onClick={() => {
                            const suggestionText = suggestion.trim();
                            setInput(suggestionText);
                            onSuggestionClick?.();
                            // Create a synthetic form event and pass the suggestion text directly
                            const syntheticEvent = {
                                preventDefault: () => { },
                            } as React.FormEvent<HTMLFormElement>;
                            handleSubmit(syntheticEvent, suggestionText);
                        }}
                        className="text-sm cursor-pointer"
                    >
                        {suggestion.trim()}
                    </Button>
                </motion.div>
            ))}
        </div>
    );
}