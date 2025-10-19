export function VideoSection() {
    return (
        <section className="px-4 sm:px-6 lg:px-8 h-full mb-42">
            <div className="max-w-6xl mx-auto">
                <div className="text-center space-y-6 mb-8 md:mb-12 lg:mb-16">
                    <h2 className="text-white text-4xl sm:text-5xl">
                        Cualquiera puede crear
                    </h2>
                    <p className="mx-auto max-w-2xl">
                        Crea todo software para tu negocio. Desde un CRM personalizado, una tienda o un ERP, hasta la herramienta al límite de tu imaginación.
                    </p>
                </div>

                <div className="relative max-w-5xl mx-auto">
                    <div className="aspect-video rounded-lg border-2 border-white overflow-hidden bg-[#040404]">
                        <iframe
                            src="https://www.youtube.com/embed/SghN9ChCzVs?autoplay=1&mute=1&loop=1&playlist=SghN9ChCzVs&controls=0&showinfo=0&rel=0&modestbranding=1"
                            title="YouTube video player"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                            className="w-full h-full"
                        />
                    </div>
                </div>
            </div>
        </section>
    )
}