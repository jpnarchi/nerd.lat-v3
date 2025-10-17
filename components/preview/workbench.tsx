import { SandpackProvider, SandpackLayout, SandpackCodeEditor } from "@codesandbox/sandpack-react";
import { Button } from "../ui/button";
import { ArrowLeftIcon, CodeXml, Download, Eye } from "lucide-react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Id } from "@/convex/_generated/dataModel";
import { CreateTemplateDialog } from "./create-template-dialog";
import { Loader } from "../ai-elements/loader";
import { SandpackPreviewClient } from "./sandpack-preview-client";
import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";
import { WorkbenchFileExplorer } from "./custom-file-explorer";
import { elementInspectorJs, indexJs } from "@/lib/element-inspector-files";
import { DeployButton } from "./deploy-button";
import { dependencies } from "@/lib/dependencies";
import { DeviceSelector } from "../global/device-selector";
import { DeviceType } from "@/lib/interfaces";
import { getDeviceDimensions } from "@/lib/device-dimensions";
import JSZip from "jszip";
import { toast } from "sonner";
import { convertToViteFormat } from "@/lib/vite-files";

export function Workbench({ id, version }: { id: Id<"chats">, version: number }) {
    const isAdmin = useQuery(api.users.isAdmin);
    const [isBackButtonLoading, setIsBackButtonLoading] = useState(false);
    const [showCode, setShowCode] = useState(false);
    const files = useQuery(api.files.getAll, { chatId: id, version });
    const [isDesktop, setIsDesktop] = useState(false);
    const [deviceType, setDeviceType] = useState<DeviceType>('desktop');
    const [isDownloading, setIsDownloading] = useState(false);
    const router = useRouter();

    useEffect(() => {
        const checkScreenSize = () => {
            setIsDesktop(window.innerWidth >= 1024); // lg breakpoint
        };

        checkScreenSize();
        window.addEventListener('resize', checkScreenSize);

        return () => window.removeEventListener('resize', checkScreenSize);
    }, []);

    const handleDownload = async () => {
        if (!files) return;

        try {
            setIsDownloading(true);

            // Convert files to Vite format
            const viteFormattedFiles = convertToViteFormat(files);

            // Create a new JSZip instance
            const zip = new JSZip();

            // Add each file to the zip
            viteFormattedFiles.forEach(({ file, data }) => {
                zip.file(file, data);
            });

            // Generate the zip file
            const content = await zip.generateAsync({ type: "blob" });

            // Create a download link and trigger it
            const url = window.URL.createObjectURL(content);
            const link = document.createElement("a");
            link.href = url;
            link.download = `project-v${version}.zip`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);

            toast.success("¡Descarga completada!");
        } catch (error) {
            console.error("Error downloading files:", error);
            toast.error("Error al descargar los archivos");
        } finally {
            setIsDownloading(false);
        }
    };

    if (!files) {
        return (
            <div className="h-screen flex items-center justify-center">
                <div className="flex flex-col items-center gap-2">
                    <Loader />
                </div>
            </div>
        );
    }

    if (!files["/index.js"] || !files["/components/ElementInspector.js"]) {
        files["/index.js"] = indexJs;
        files['/components/ElementInspector.js'] = elementInspectorJs
    }

    return (
        <div className="h-screen flex flex-col px-4 md:px-12 pt-4 pb-24 md:pb-12">
            <div className="flex flex-row justify-between items-center">
                <Button
                    variant="ghost"
                    className="cursor-pointer"
                    onClick={() => {
                        setIsBackButtonLoading(true);
                        router.push(`/chat/${id}`);
                        router.refresh();
                    }}
                >
                    {isBackButtonLoading ? (<Loader />) : (<ArrowLeftIcon className="size-4" />)}
                    {isBackButtonLoading ? "Cargando" : "Volver a Chat"}
                </Button>

                <div className="flex gap-2">
                    {isAdmin && <CreateTemplateDialog files={files} />}
                    <Button
                        size="sm"
                        variant="outline"
                        className="cursor-pointer"
                        onClick={handleDownload}
                        disabled={isDownloading}
                    >
                        {isDownloading ? (
                            <Loader />
                        ) : (
                            <Download className="size-4" />
                        )}
                    </Button>
                    {isDesktop && (
                        <DeviceSelector
                            deviceType={deviceType}
                            onDeviceChange={setDeviceType}
                        />
                    )}
                    <Button
                        size="sm"
                        variant="outline"
                        className="cursor-pointer"
                        onClick={() => setShowCode(!showCode)}
                    >
                        {showCode ? <Eye className="size-4" /> : <CodeXml className="size-4" />}
                    </Button>
                    <DeployButton id={id} version={version} />
                </div>
            </div>
            <div
                className="flex-1 rounded-lg overflow-hidden mt-4 flex justify-center mx-auto"
                style={{
                    width: getDeviceDimensions(deviceType).width,
                    maxWidth: '100%'
                }}
            >
                <SandpackProvider
                    key={`${showCode ? 'code' : 'preview'}-${deviceType}`}
                    files={files}
                    theme="dark"
                    template="react"
                    options={{
                        externalResources: ['https://cdn.tailwindcss.com'],
                        autorun: true,
                    }}
                    customSetup={{
                        dependencies: dependencies
                    }}
                    style={{
                        height: getDeviceDimensions(deviceType).height,
                        width: getDeviceDimensions(deviceType).width,
                        maxWidth: '100%'
                    }}
                >
                    <SandpackLayout style={{
                        height: getDeviceDimensions(deviceType).height,
                        width: getDeviceDimensions(deviceType).width,
                        maxWidth: '100%'
                    }}>
                        {!showCode && (
                            <SandpackPreviewClient chatId={id} />
                        )}
                        {showCode && (
                            <>
                                {isDesktop && (
                                    <WorkbenchFileExplorer
                                        chatId={id}
                                        version={version}
                                        initialFiles={files}
                                    />
                                )}
                                <SandpackCodeEditor
                                    showLineNumbers={true}
                                    showTabs={true}
                                    showRunButton={false}
                                    style={{
                                        height: '100%',
                                        minHeight: '100%'
                                    }}
                                />
                            </>
                        )}
                    </SandpackLayout>
                </SandpackProvider>
            </div>
        </div>
    );
}