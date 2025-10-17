import { RotateCcw } from "lucide-react";
import { Card } from "../../ui/card";
import { useRouter } from "next/navigation";
import { Id } from "@/convex/_generated/dataModel";
import { useState } from "react";
import { Loader } from "@/components/ai-elements/loader";
import { Button } from "@/components/ui/button";
import { formatCreationTime } from "@/lib/utils";
import { RestoreDialog } from "./restore-dialog";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { InspectorIcon } from "@/components/global/icons";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function PreviewButton({
    id,
    version,
    creationTime,
    currentVersion,
    supabaseProjectDeletionDate,
    showDialog,
}: {
    id: Id<"chats">,
    version: number,
    creationTime: string,
    currentVersion: number | null | undefined,
    supabaseProjectDeletionDate?: number | null,
    showDialog: boolean
}) {
    const [isLoading, setIsLoading] = useState(false);
    const [isRestoreDialogOpen, setIsRestoreDialogOpen] = useState(false);
    const [isDeletionWarningDialogOpen, setIsDeletionWarningDialogOpen] = useState(false);
    const router = useRouter();
    const restoreVersion = useMutation(api.messages.restoreVersion);

    const formatDeletionDate = (timestamp: number) => {
        const date = new Date(timestamp);
        return date.toLocaleString('es-ES', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const handleViewPage = () => {
        if (supabaseProjectDeletionDate && showDialog) {
            setIsDeletionWarningDialogOpen(true);
        } else {
            setIsLoading(true);
            router.push(`/chat/${id}/preview/${version}`);
        }
    };

    const handleConfirmViewPage = () => {
        setIsDeletionWarningDialogOpen(false);
        setIsLoading(true);
        router.push(`/chat/${id}/preview/${version}`);
    };
    return (
        <div className="flex flex-col gap-2 w-full">
            <Card className="group relative w-full flex flex-row items-center gap-4 px-4 py-3 rounded-lg border border-border bg-card hover:border-border/80 hover:shadow-sm transition-all duration-200">

                {/* Contenido central */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                        <p className="font-semibold text-foreground">Versión {version}</p>
                    </div>
                    <p className="text-sm text-muted-foreground">{formatCreationTime(creationTime)}</p>
                </div>

                {/* Botones de acción */}
                <div className="flex items-center gap-2">
                    {/* Botón restaurar - solo mostrar si no es la versión actual */}
                    {currentVersion !== undefined && currentVersion !== null && version !== (currentVersion - 1) && (
                        <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setIsRestoreDialogOpen(true)}
                            className="flex-shrink-0"
                            title="Restaurar esta versión"
                        >
                            <RotateCcw className="w-4 h-4" />
                        </Button>
                    )}

                    <Button
                        size="sm"
                        onClick={handleViewPage}
                        disabled={isLoading}
                        className="bg-green-700 hover:bg-green-600 text-white cursor-pointer"
                    >
                        {isLoading ? (
                            <>
                                <Loader className="w-4 h-4" />
                                Cargando
                            </>
                        ) : (
                            <>
                                Ver Página
                            </>
                        )}
                    </Button>
                </div>

                {/* Restore Dialog */}
                <RestoreDialog
                    isOpen={isRestoreDialogOpen}
                    onOpenChange={setIsRestoreDialogOpen}
                    version={version}
                    onRestore={async () => {
                        await restoreVersion({ chatId: id, version });
                        window.location.reload();
                    }}
                />

                {/* Deletion Warning Dialog */}
                <Dialog open={isDeletionWarningDialogOpen} onOpenChange={setIsDeletionWarningDialogOpen}>
                    <DialogContent className="sm:max-w-[425px]">
                        <DialogHeader>
                            <DialogTitle>Proyecto se Autoeliminará</DialogTitle>
                            <DialogDescription>
                                Este proyecto se eliminará automáticamente el {supabaseProjectDeletionDate ? formatDeletionDate(supabaseProjectDeletionDate) : 'fecha no disponible'}.
                                Para evitar que se borre, mejora tu plan.
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                            <Button
                                variant="outline"
                                onClick={() => setIsDeletionWarningDialogOpen(false)}
                                className="cursor-pointer"
                            >
                                Cancelar
                            </Button>
                            <Button
                                className="bg-green-700 hover:bg-green-600 text-white cursor-pointer"
                                onClick={handleConfirmViewPage}
                            >
                                Ver Página
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </Card>
            <div className="flex flex-row items-center gap-2 text-xs text-muted-foreground italic">
                <div className="flex flex-row items-center gap-1">
                    <p>Tip: Usa el botón</p>
                </div>
                <div className="bg-green-600 rounded-sm p-0.5">
                    <span className="text-white"><InspectorIcon /></span>
                </div>
                <p>para editar la página.</p>
            </div>
        </div>
    )
}