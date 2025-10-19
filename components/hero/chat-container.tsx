'use client'

import { useRef, useState, useEffect } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { MessageInput } from "./message-input"
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { toast } from "sonner";
import { Footer } from "../global/footer";
import { createPromptWithAttachments } from "@/lib/utils";
import { PricingPopup } from "../pricing/pricing-popup";
import { PromptSuggestions } from "./prompt-suggestions";
import CapabilityWidgets from "./capability-widgets";
import { VideoSection } from "./video-section";
import { ScrollArea } from "../ui/scroll-area";
import { ChevronDown } from "lucide-react";

export function ChatContainer() {
    const { isSignedIn } = useAuth();
    const [input, setInput] = useState('')
    const [isLoading, setIsLoading] = useState(false);
    const [files, setFiles] = useState<File[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [showPricingPopup, setShowPricingPopup] = useState(false);
    const [suggestionsDisabled, setSuggestionsDisabled] = useState(false);
    const [scrollArrowOpacity, setScrollArrowOpacity] = useState(1);
    const scrollAreaRef = useRef<HTMLDivElement>(null);

    const router = useRouter();
    const user = useQuery(api.users.getUserInfo);
    const canCreateChat = useQuery(api.chats.canCreateChat);

    const createChat = useMutation(api.chats.create);
    const createMessage = useMutation(api.messages.create);
    const generateUploadUrl = useMutation(api.messages.generateUploadUrl);
    const saveFile = useMutation(api.messages.saveFile);
    const updateParts = useMutation(api.messages.updateParts);

    // Load saved draft on component mount
    useEffect(() => {
        const savedDraft = localStorage.getItem('nerd-lat-draft');
        if (savedDraft) {
            setInput(savedDraft);
        }
    }, []);

    // Save to localStorage every time input changes (only if not signed in)
    useEffect(() => {
        if (!isSignedIn) {
            localStorage.setItem('nerd-lat-draft', input);
        }
    }, [input, isSignedIn]);

    // Handle scroll detection
    useEffect(() => {
        const scrollElement = scrollAreaRef.current?.querySelector('[data-radix-scroll-area-viewport]');

        if (!scrollElement) return;

        const handleScroll = () => {
            const scrollTop = scrollElement.scrollTop;
            // Fade out arrow if user has scrolled down more than 100px
            setScrollArrowOpacity(scrollTop < 100 ? 1 : 0);
        };

        scrollElement.addEventListener('scroll', handleScroll);
        return () => scrollElement.removeEventListener('scroll', handleScroll);
    }, []);

    const scrollToContent = () => {
        const scrollElement = scrollAreaRef.current?.querySelector('[data-radix-scroll-area-viewport]');
        if (scrollElement) {
            scrollElement.scrollTo({
                top: 600,
                behavior: 'smooth'
            });
        }
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>, inputOverride?: string) => {
        e.preventDefault();
        if (!isSignedIn) {
            router.push('/sign-in');
            return
        }

        // Check if user can create more chats (server-side validation)
        if (canCreateChat && !canCreateChat.canCreate) {
            setShowPricingPopup(true);
            return;
        }

        setIsLoading(true);
        const actualInput = inputOverride !== undefined ? inputOverride : input;

        try {
            if (actualInput.trim() || files.length > 0) {
                const chatId = await createChat();

                // create message 
                const messageId = await createMessage({
                    chatId,
                    role: "user",
                    parts: [{ type: "text", text: '' }],
                });

                const fileUrls = [];
                let prompt = actualInput

                // check if files are present 
                if (files.length > 0) {
                    for (const file of files) {
                        const postUrl = await generateUploadUrl();
                        const result = await fetch(postUrl, {
                            method: "POST",
                            headers: { "Content-Type": file.type },
                            body: file,
                        });
                        const { storageId } = await result.json();

                        const { url } = await saveFile({
                            storageId,
                            messageId: messageId,
                            type: file.type,
                        });

                        fileUrls.push({ url: url, type: file.type });
                    }

                    prompt = createPromptWithAttachments(input, fileUrls);
                }

                await updateParts({
                    messageId: messageId,
                    parts: [{ type: "text", text: prompt }],
                });

                // setFiles([]);
                // if (fileInputRef.current) {
                //     fileInputRef.current.value = '';
                // }

                localStorage.removeItem('nerd-lat-draft');

                router.push(`/chat/${chatId}`);
            }
        } catch (error: any) {
            console.error(error);

            // Check if it's a chat limit error
            if (error.message && error.message.includes('Chat limit exceeded')) {
                setShowPricingPopup(true);
                return;
            }

            toast.error('Error al crear el chat');
        }
    };

    return (
        <>
            <ScrollArea ref={scrollAreaRef} className="flex flex-col h-[calc(100dvh-4rem)] bg-background">
                <AnimatePresence mode="wait">
                    <motion.div
                        key="initial-state"
                        className="flex-1 flex flex-col items-center justify-center gap-4 pb-8 h-[calc(100dvh-4rem)] sm:py-24"
                        initial={{ opacity: 1 }}
                        exit={{
                            opacity: 0,
                            y: -20,
                            transition: { duration: 0.3, ease: "easeInOut" }
                        }}
                    >
                        <motion.p
                            className="text-white text-4xl sm:text-5xl"
                            exit={{
                                y: -30,
                                opacity: 0,
                                transition: { duration: 0.2, ease: "easeInOut" }
                            }}
                        >
                            Crea tu plataforma
                        </motion.p>
                        <CapabilityWidgets />
                        <motion.div
                            className="w-full"
                            exit={{
                                y: 20,
                                opacity: 0,
                                transition: { duration: 0.3, delay: 0.1, ease: "easeInOut" }
                            }}
                        >
                            <MessageInput
                                input={input}
                                setInput={setInput}
                                handleSubmit={handleSubmit}
                                isLoading={isLoading}
                                files={files}
                                setFiles={setFiles}
                                fileInputRef={fileInputRef}
                            />
                        </motion.div>
                        <motion.div
                            className="w-full"
                            exit={{
                                y: 20,
                                opacity: 0,
                                transition: { duration: 0.3, delay: 0.1, ease: "easeInOut" }
                            }}
                        >
                            <PromptSuggestions
                                suggestions={['Crea una tienda', 'Crea un CRM', 'Crea un ERP']}
                                setInput={setInput}
                                handleSubmit={handleSubmit}
                                disabled={suggestionsDisabled}
                                onSuggestionClick={() => setSuggestionsDisabled(true)}
                            />
                        </motion.div>

                    </motion.div>
                </AnimatePresence>
                <VideoSection />
                <Footer />
            </ScrollArea>

            {/* Fixed Scroll Down Arrow at bottom of screen */}
            <motion.button
                animate={{
                    opacity: scrollArrowOpacity,
                    y: [0, 5, 0]
                }}
                transition={{
                    opacity: { duration: 0.3 },
                    y: {
                        duration: 1.5,
                        repeat: Infinity,
                        ease: "easeInOut"
                    }
                }}
                onClick={scrollToContent}
                aria-label="Scroll down to view video"
                className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-50 bg-black/20 backdrop-blur-sm rounded-full p-2 hover:bg-black/30 transition-colors"
            >
                <ChevronDown className="w-5 h-5 text-white" />
            </motion.button>

            <PricingPopup
                isOpen={showPricingPopup}
                onOpenChange={setShowPricingPopup}
            />
        </>
    )
}