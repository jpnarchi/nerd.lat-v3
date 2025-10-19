import { Code, Globe, Sparkles, Zap, DollarSign, Paperclip, MessageSquare, Layout, Gift, Pencil } from 'lucide-react';
import { useState, useEffect } from 'react';

export default function CapabilityWidgets() {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [textVisible, setTextVisible] = useState(true);

    const capabilities = [
        {
            id: 'free',
            icon: Gift,
            title: '4 versiones gratis',
            description: 'Versiones sin costo'
        },
        {
            id: 'code',
            icon: Code,
            title: 'Crea cualquier página',
            description: 'Proyectos React'
        },
        {
            id: 'template',
            icon: Layout,
            title: 'Usa una plantilla',
            description: 'Plantillas prediseñadas'
        },
        {
            id: 'edit',
            icon: Pencil,
            title: 'Edita con la pluma',
            description: 'Modificar código'
        },
        {
            id: 'read',
            icon: Paperclip,
            title: 'Sube documentos y fotos',
            description: 'Documentos y archivos'
        },
        {
            id: 'chat',
            icon: MessageSquare,
            title: 'Chatea para terminar',
            description: 'Conversa con la IA'
        },
        {
            id: 'search',
            icon: Globe,
            title: 'Busca en Google',
            description: 'Información online'
        },
        {
            id: 'image',
            icon: Sparkles,
            title: 'Genera imágenes con IA',
            description: 'Generación automática'
        },
        {
            id: 'database',
            icon: Zap,
            title: 'Base de datos con Supabase',
            description: 'Base de datos'
        },
        {
            id: 'payment',
            icon: DollarSign,
            title: 'Procesa pagos con Stripe',
            description: 'Procesamiento pagos'
        }
    ];

    // Auto-rotate every 3 seconds
    useEffect(() => {
        if (!isPaused) {
            const interval = setInterval(() => {
                setTextVisible(false);
                setTimeout(() => {
                    setCurrentIndex((prev) => (prev + 1) % capabilities.length);
                    setTimeout(() => setTextVisible(true), 150);
                }, 200);
            }, 3000);
            return () => clearInterval(interval);
        }
    }, [isPaused, capabilities.length]);

    const getVisibleItems = () => {
        const prevIndex = currentIndex === 0 ? capabilities.length - 1 : currentIndex - 1;
        const nextIndex = currentIndex === capabilities.length - 1 ? 0 : currentIndex + 1;

        return [
            { ...capabilities[prevIndex], position: 'left', index: prevIndex },
            { ...capabilities[currentIndex], position: 'center', index: currentIndex },
            { ...capabilities[nextIndex], position: 'right', index: nextIndex }
        ];
    };

    const handleClick = (targetIndex: number) => {
        if (targetIndex === currentIndex) return;

        setTextVisible(false);
        setTimeout(() => {
            setCurrentIndex(targetIndex);
            setTimeout(() => setTextVisible(true), 150);
        }, 200);

        setIsPaused(true);
        setTimeout(() => setIsPaused(false), 5000);
    };

    const visibleItems = getVisibleItems();
    const currentCapability = capabilities[currentIndex];

    return (
        <div className="mt-2">
            <div className="relative flex justify-center items-center overflow-hidden py-2">
                {/* Fade gradients */}
                <div className="absolute left-0 top-0 bottom-0 w-8 bg-transparent z-10 pointer-events-none"></div>
                <div className="absolute right-0 top-0 bottom-0 w-8 bg-transparent z-10 pointer-events-none"></div>

                <div className="flex items-center gap-3">
                    {visibleItems.map((item, index) => {
                        const Icon = item.icon;
                        const isCenter = item.position === 'center';
                        const opacity = isCenter ? 'opacity-100' : 'opacity-40';
                        const scale = isCenter ? 'scale-100' : 'scale-80';
                        const iconColor = isCenter ? 'text-white' : 'text-gray-400';

                        return (
                            <div
                                key={`${item.id}-${item.position}`}
                                className={`w-10 h-10 rounded-full border  flex items-center justify-center cursor-pointer transition-all duration-500 ease-out ${iconColor} ${opacity} ${scale} hover:scale-101`}
                                onClick={() => handleClick(item.index)}
                            >
                                <Icon size={16} strokeWidth={2} />
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className="h-5 flex items-center justify-center mt-1">
                <p className={`text-white text-sm italic text-center transition-opacity duration-400 ease-in-out ${textVisible ? 'opacity-100' : 'opacity-0'}`}>
                    {currentCapability.title}
                </p>
            </div>
        </div>
    );
}