import { motion } from "framer-motion";
import { parseAttachmentsFromText } from "@/lib/utils";
import Image from "next/image";
import { UserIcon } from "@/components/global/icons";
import { AlertCircle, AlertTriangle, Database, File, FilePlus, SquareDashedMousePointer, SquareFunction } from "lucide-react";
import { Markdown } from "@/components/global/markdown";
import { Attachments } from "./attachments";
import { LoadingToolMessage } from "./tools/loading-tool-message";
import { AnimatedToolMessage } from "./tools/animated-tool-message";
import { Loader } from "@/components/ai-elements/loader";
import { GoogleIcon } from "@/components/global/icons";
import { ClipIcon, ErrorIcon } from "@/components/global/icons";
import { PreviewButton } from "./tools/preview-button";
import { Skeleton } from "../ui/skeleton";
import { Id } from "@/convex/_generated/dataModel";
import { ConnectStripe } from "../payments/connect-stripe";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { ResultToolMessage } from "./tools/result-tool-message";

export function ChatMessage({
    id,
    messageId,
    parts,
    role,
    isLoading,
    currentVersion,
    isNewMessage = false,
    onSupabaseProjectSelect,
    disableConnectOrg,
    onStripeConnected,
    disableConnectStripe
}: {
    id: Id<"chats">;
    messageId: string;
    parts: any[];
    role: string;
    isLoading: boolean;
    currentVersion: number | null | undefined;
    isNewMessage?: boolean;
    onSupabaseProjectSelect: (projectId: string, projectName: string) => void;
    disableConnectOrg: boolean;
    onStripeConnected: (publishableKey: string) => void;
    disableConnectStripe: boolean;
}) {
    const supabaseProjectDeletionDate = useQuery(api.chats.getSupabaseProjectDeletionDate, { chatId: id });
    const userPlan = useQuery(api.users.getUserPlan, {});
    const isAdmin = useQuery(api.users.isAdmin, {});
    return (
        <motion.div
            key={messageId}
            className={`flex flex-row gap-4 px-4 py-1 w-full md:w-[500px] md:px-0 first-of-type:pt-2 overflow-hidden`}
            initial={isNewMessage ? { y: 10, opacity: 0 } : false}
            animate={{ y: 0, opacity: 1 }}
            transition={{
                duration: 0.1,
                ease: "easeOut"
            }}
        >
            <div className="flex flex-col gap-2 w-full">
                {parts.map((part, index) => {
                    // console.log(part)
                    if (part.type === "text") {
                        const { files, displayText: originalText } = parseAttachmentsFromText(part.text);
                        const displayText = originalText.includes("Anon Key:")
                            ? originalText.slice(0, originalText.indexOf("Anon Key:"))
                            : originalText.includes("STRIPE_PUBLISHABLE_KEY:")
                                ? originalText.slice(0, originalText.indexOf("STRIPE_PUBLISHABLE_KEY:"))
                                : originalText;
                        // const displayText = originalText;

                        return (
                            <div key={index} className="text-zinc-800 dark:text-zinc-300 flex flex-col gap-4 mb-2">
                                <div className="flex flex-row gap-3 items-start">
                                    {role === 'assistant' && (
                                        <div className="shrink-0 mt-2">
                                            <Image src="/lentes.svg" alt="logo" width={24} height={24} priority />
                                        </div>
                                    )}
                                    {role === 'user' && (
                                        <div className="size-[24px] border rounded-sm p-1 flex flex-col justify-center items-center shrink-0 text-zinc-500">
                                            <UserIcon />
                                        </div>
                                    )}
                                    <div className="flex-1 min-w-0 break-words overflow-wrap-anywhere">
                                        {role === "user" && displayText.includes("Selected Element:") ? (
                                            <div className="flex flex-row gap-2 items-center text-green-600">
                                                <SquareDashedMousePointer className="size-4" />
                                                <p>Elemento seleccionado</p>
                                            </div>
                                        ) : role === "user" && displayText.includes("Sandpack Error:") ? (
                                            <div className="flex flex-row gap-2 items-center text-yellow-500">
                                                <AlertTriangle className="size-4" />
                                                <p>Corrige el error</p>
                                            </div>
                                        ) : (
                                            <>{displayText && <Markdown>{displayText}</Markdown>}</>
                                        )}
                                    </div>
                                </div>

                                {files.length > 0 && (
                                    <Attachments files={files} />
                                )}
                            </div>
                        )
                    }

                    if (part.type === "tool-createProject") {
                        if (part.output && part.state && part.state === 'output-available') {
                            const response = part.output as any;
                            const success = response.success as boolean;
                            const error = response.error as string | null;
                            return (
                                <div key={index}>
                                    <ResultToolMessage
                                        icon={<FilePlus className="size-4" />}
                                        message={"Proyecto creado exitosamente"}
                                        success={success}
                                        error={error}
                                    />
                                </div>
                            )
                        }
                        if (isLoading) {
                            return (
                                <div key={index}>
                                    <AnimatedToolMessage
                                        icon={<FilePlus className="size-4" />}
                                        message={"Creando proyecto..."}
                                        isLoading={true}
                                        animatedMessages={[
                                            "Creando proyecto...",
                                            "Configurando base de datos...",
                                            "Inicializando proyecto...",
                                            "Configurando conexión...",
                                            "Verificando estado del proyecto...",
                                            "Finalizando configuración...",
                                            "Instalando dependencias...",
                                            "Configurando variables de entorno...",
                                            "Creando estructura de archivos...",
                                            "Configurando autenticación...",
                                            "Inicializando servicios...",
                                            "Configurando middleware...",
                                            "Estableciendo conexiones...",
                                            "Validando configuración...",
                                            "Optimizando rendimiento...",
                                            "Preparando despliegue...",
                                            "Ejecutando pruebas...",
                                            "Generando documentación...",
                                            "Configurando monitoreo...",
                                            "Completando setup..."
                                        ]}
                                    />
                                </div>
                            )
                        }
                    }

                    if (part.type === "tool-manageFile") {
                        if (part.output && part.state && part.state === 'output-available') {
                            const response = part.output as any;
                            const message = response.message as string;
                            const success = response.success as boolean;
                            const error = response.error as string | null;
                            return (
                                <div key={index}>
                                    <ResultToolMessage
                                        icon={<File className="size-4" />}
                                        message={message || "Actualizado"}
                                        success={success}
                                        error={error}
                                    />
                                </div>
                            )
                        }
                        if (isLoading) {
                            return (
                                <div key={index}>
                                    <LoadingToolMessage
                                        icon={<File className="size-4" />}
                                        message={"Cargando..."}
                                    />
                                </div>
                            )
                        }
                    }

                    if (part.type === "tool-showPreview") {
                        if (part.output && part.state && part.state === 'output-available') {
                            const response = part.output as any;
                            const version = response.version as number;
                            const creationTime = response.creationTime as string;
                            const success = response.success as boolean;
                            const error = response.error as string | null;
                            return (
                                <div key={index} className="flex flex-row gap-3 pt-2 pb-4 pl-8">
                                    <PreviewButton
                                        id={id}
                                        version={version || 1}
                                        creationTime={creationTime}
                                        currentVersion={currentVersion}
                                        supabaseProjectDeletionDate={supabaseProjectDeletionDate}
                                        showDialog={userPlan === "free" && !isAdmin}
                                    />
                                </div>
                            )
                        }
                        if (isLoading) {
                            return (
                                <div key={index} className="flex flex-row gap-4 items-center pt-2">
                                    {role === 'assistant' && (
                                        <Image src="/lentes.svg" alt="logo" width={24} height={24} />
                                    )}
                                    <div className="flex flex-row gap-2 items-center">
                                        <Loader />
                                        <div className="text-zinc-500 italic">
                                            Cargando vista previa...
                                        </div>
                                    </div>
                                </div>
                            )
                        }
                    }

                    if (part.type === "tool-webSearch") {
                        if (part.output && part.state && part.state === 'output-available') {
                            const response = part.output as any;
                            const success = response.success as boolean;
                            const error = response.error as string | null;
                            return (
                                <div key={index}>
                                    <ResultToolMessage
                                        icon={<GoogleIcon />}
                                        message={"Buscado en internet"}
                                        success={success}
                                        error={error}
                                    />
                                </div>
                            )
                        }
                        if (isLoading) {
                            return (
                                <div key={index}>
                                    <LoadingToolMessage
                                        icon={<GoogleIcon />}
                                        message={"Buscado en internet..."}
                                    />
                                </div>
                            )
                        }
                    }

                    if (part.type === "tool-readAttachment") {
                        if (part.output && part.state && part.state === 'output-available') {
                            const response = part.output as any;
                            const message = response.message as string;
                            const success = response.success as boolean;
                            const error = response.error as string | null;
                            return (
                                <div key={index}>
                                    <ResultToolMessage
                                        icon={<ClipIcon />}
                                        message={"Archivo leído"}
                                        success={success}
                                        error={error}
                                    />
                                </div>
                            )
                        }
                        if (isLoading) {
                            return (
                                <div key={index}>
                                    <LoadingToolMessage
                                        icon={<ClipIcon />}
                                        message={"Leyendo archivo..."}
                                    />
                                </div>
                            )
                        }
                    }

                    if (part.type === "tool-supabaseSQLQuery") {
                        if (part.output && part.state && part.state === 'output-available') {
                            const response = part.output as any;
                            const success = response.success as boolean;
                            const error = response.error as string | null;
                            return (
                                <div key={index}>
                                    <ResultToolMessage
                                        icon={<Database className="size-4" />}
                                        message={"Base de datos actualizada"}
                                        success={success}
                                        error={error}
                                    />
                                </div>
                            )
                        }
                        if (isLoading) {
                            return (
                                <div key={index}>
                                    <LoadingToolMessage
                                        icon={<Database className="size-4" />}
                                        message={"Actualizando base de datos..."}
                                    />
                                </div>
                            )
                        }
                    }

                    if (part.type === "tool-connectToStripe") {
                        if (part.output && part.state && part.state === 'output-available') {
                            const response = part.output as any;
                            const message = response.message as string;
                            return (
                                <div key={index} className="flex flex-row gap-3 pt-2 pb-4 pl-8">
                                    <ConnectStripe
                                        id={id}
                                        onStripeConnected={onStripeConnected}
                                        disableConnectStripe={disableConnectStripe}
                                    />
                                </div>
                            )
                        }
                        if (isLoading) {
                            return (
                                <div key={index} className="flex flex-row gap-3 pt-2 pb-4 pl-8">
                                    <ConnectStripe
                                        id={id}
                                        onStripeConnected={onStripeConnected}
                                        disableConnectStripe={disableConnectStripe}
                                    />
                                </div>
                            )
                        }
                    }

                    if (part.type === "tool-deployEdgeFunction") {
                        if (part.output && part.state && part.state === 'output-available') {
                            const response = part.output as any;
                            const message = response.message as string;
                            const success = response.success as boolean;
                            const error = response.error as string | null;
                            return (
                                <div key={index}>
                                    <ResultToolMessage
                                        icon={<SquareFunction className="size-4" />}
                                        message={"Edge function desplegada"}
                                        success={success}
                                        error={error}
                                    />
                                </div>
                            )
                        }
                        if (isLoading) {
                            return (
                                <div key={index}>
                                    <LoadingToolMessage
                                        icon={<SquareFunction className="size-4" />}
                                        message={"Desplegando edge function..."}
                                    />
                                </div>
                            )
                        }
                    }

                    if (part.type === "tool-generateImageTool") {
                        if (part.output && part.state && part.state === 'output-available') {
                            const response = part.output as any;
                            const message = response.message as string;
                            const imageUrl = response.imageUrl as string;
                            const success = response.success as boolean;
                            const error = response.error as string | null;
                            return (
                                <div key={index} className="flex flex-row gap-4 items-start py-2">
                                    {role === 'assistant' && (
                                        <Image src="/lentes.svg" alt="logo" width={24} height={24} />
                                    )}
                                    {imageUrl && (
                                        <a href={imageUrl} target="_blank" rel="noopener noreferrer">
                                            <Image
                                                src={imageUrl}
                                                alt="imagen generada"
                                                width={250}
                                                height={125}
                                                className="rounded-xl"
                                            />
                                        </a>
                                    )}
                                    {!imageUrl && (
                                        <div className="flex items-center justify-center h-[125px] w-[250px] rounded-xl border border-destructive/50 text-destructive bg-destructive/5">
                                            <div className="flex items-center gap-2 text-sm font-medium">
                                                <ErrorIcon />
                                                <span>Error al generar la imagen</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )
                        }
                        if (isLoading) {
                            return (
                                <div key={index} className="flex flex-row gap-4 items-start py-2">
                                    {role === 'assistant' && (
                                        <Image src="/lentes.svg" alt="logo" width={24} height={24} />
                                    )}
                                    <div className="flex flex-col space-y-3">
                                        <Skeleton className="h-[250px] w-[250px] rounded-xl" />
                                    </div>
                                </div>
                            )
                        }
                    }
                })}
            </div>
        </motion.div>
    )
}