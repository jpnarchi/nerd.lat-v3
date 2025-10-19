'use client'

import { SandpackPreview, useSandpack } from "@codesandbox/sandpack-react";
import { useEffect, useState } from "react";
import { Id } from "@/convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useRouter } from "next/navigation";
import { Button } from "../ui/button";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Loader } from "../ai-elements/loader";
import { useQuery } from "convex/react";
import { PricingPopup } from "../pricing/pricing-popup";

const ERROR_TYPES = [
    'Error',
    'SyntaxError',
    'TypeError',
    'ReferenceError',
    'DependencyNotFoundError',
    'ModuleNotFoundError',
    'CssSyntaxError'
] as const;

interface SandpackMessage {
    type?: string;
    title?: string;
    source?: string;
    status?: string;
    message?: string;
    path?: string;
    line?: number;
    log?: Array<{ data: string[] }>;
}

export function SandpackPreviewClient({ chatId }: { chatId: Id<"chats"> }) {
    const { listen } = useSandpack();
    const createMessage = useMutation(api.messages.create);
    const [hasError, setHasError] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string>("");
    const [isErrorExpanded, setIsErrorExpanded] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const hasReachedLimit = useQuery(api.users.hasReachedVersionLimit, { chatId: chatId });
    const [showPricingPopup, setShowPricingPopup] = useState(false);
    const router = useRouter();

    function handleSandpackMessage(msg: SandpackMessage): void {
        if (isErrorMessage(msg)) {
            console.log(msg, 'ERROR');
            setHasError(true);

            if (msg.source === 'browser') {
                const title = msg.title;
                const message = msg.message;
                const path = msg.path;
                const line = msg.line;
                const prompt = `Sandpack Error: Error: ${title}, Message: ${message}, Path: ${path}, Line: ${line}`;
                // console.log(prompt);
                setErrorMessage(`${prompt}`);
            }
            return;
        }

        switch (msg.type) {
            case 'status':
                console.log('Status:', msg.status);
                break;
            case 'success':
                setHasError(false);
                setErrorMessage("");
                break;
            case 'console':
                handleConsoleMessage(msg);
                break;
        }
    }

    function isErrorMessage(msg: SandpackMessage): boolean {
        return ERROR_TYPES.includes(msg.title as any);
    }

    async function handleConsoleMessage(msg: SandpackMessage): Promise<void> {
        const logData = msg.log?.[0]?.data?.[0];

        if (logData?.includes('Selected Element:')) {
            console.log('INPUT:', logData);

            if (hasReachedLimit) {
                setShowPricingPopup(true);
                return;
            }

            // create message 
            await createMessage({
                chatId,
                role: "user",
                parts: [{ type: "text", text: logData }],
            });

            router.push(`/chat/${chatId}`);
            router.refresh();
        }
    }

    useEffect(() => {
        const stopListening = listen((msg: SandpackMessage) => {
            handleSandpackMessage(msg);
        });

        return stopListening;
    }, [listen]);

    if (hasError) {
        return (
            <>
                <PricingPopup
                    isOpen={showPricingPopup}
                    onOpenChange={setShowPricingPopup}
                />
                <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center bg-card border rounded-lg gap-4">
                    <div className="flex flex-col items-center justify-center">
                        <div className="text-5xl mb-4">⚠️</div>
                        <h3 className="text-xl font-semibold mb-2">
                            Error en la Vista Previa
                        </h3>
                        <p className="text-sm text-muted-foreground">
                            Hubo un error al cargar la vista previa del código.
                        </p>
                    </div>
                    {errorMessage && (
                        <div className="bg-secondary border rounded-md max-w-sm w-full">
                            <button
                                onClick={() => setIsErrorExpanded(!isErrorExpanded)}
                                className="w-full flex items-center justify-between p-3 text-sm font-medium hover:bg-secondary/80 transition-colors cursor-pointer"
                            >
                                <span>Detalles del error</span>
                                {isErrorExpanded ? (
                                    <ChevronDown className="h-4 w-4" />
                                ) : (
                                    <ChevronRight className="h-4 w-4" />
                                )}
                            </button>
                            {isErrorExpanded && (
                                <div className="px-3 pb-3 text-sm font-mono break-words border-t pt-2">
                                    <span>{errorMessage}</span>
                                </div>
                            )}
                        </div>
                    )}
                    <Button
                        variant="default"
                        className="mt-2 cursor-pointer"
                        disabled={isLoading}
                        onClick={async () => {
                            if (hasReachedLimit) {
                                setShowPricingPopup(true);
                                return;
                            }

                            setIsLoading(true);
                            // create message 
                            await createMessage({
                                chatId,
                                role: "user",
                                parts: [{ type: "text", text: errorMessage }],
                            });

                            router.push(`/chat/${chatId}`);
                            router.refresh();
                        }}
                    >
                        Resolver Error
                        {isLoading && (<Loader />)}
                    </Button>
                </div>
            </>
        );
    }

    return (
        <div className="h-full w-full">
            <PricingPopup
                isOpen={showPricingPopup}
                onOpenChange={setShowPricingPopup}
            />
            <SandpackPreview
                showOpenInCodeSandbox={false}
                showRefreshButton={false}
                showNavigator={true}
                style={{ height: '100%', width: '100%' }}
            />
        </div>
    );
}