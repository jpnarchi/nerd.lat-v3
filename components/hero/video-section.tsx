export function VideoSection() {
    return (
        <section className="py-32 lg:py-42 px-4 sm:px-6 lg:px-8">
            <div className="max-w-6xl mx-auto">
                <div className="text-center space-y-6 mb-8 md:mb-12 lg:mb-16">
                    <h2 className="text-white text-4xl sm:text-5xl">
                        Cualquiera puede crear
                    </h2>
                    <p className="mx-auto max-w-2xl">
                        Crea todo software para tu negocio. Desde un CRM personalizado o un ERP, hasta la herramienta al límite de tu imaginación.
                    </p>
                </div>

                <div className="relative max-w-7xl mx-auto">
                    <div className="aspect-video rounded-lg border-2 border-white overflow-hidden bg-[#040404]">
                        <video
                            src="/Demo.mp4"
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="w-full h-full object-contain"
                        />
                    </div>
                </div>
            </div>
        </section>
    )
}