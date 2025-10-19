import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import {
    convertToModelMessages,
    experimental_generateImage as generateImage,
    generateObject,
    generateText,
    stepCountIs,
    streamText,
    UIMessage,
} from "ai";
import { httpRouter } from "convex/server";
import { z } from "zod";
import { calculateCost } from "../lib/ai-costs";
import { api, internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { httpAction } from "./_generated/server";
// import { createOpenAICompatible } from '@ai-sdk/openai-compatible';

const webSearchTool = anthropic.tools.webSearch_20250305({
    maxUses: 5,
});

const openrouter = createOpenRouter({
    apiKey: process.env.OPENROUTER_API_KEY,
});

const http = httpRouter();

// Helper function to upload image to storage within HTTP action context
async function uploadFileToStorageFromHttpAction(
    ctx: any,
    fileData: Uint8Array,
    mimeType: string
): Promise<string | null> {
    try {
        // Step 1: Store the file directly using ctx.storage.store()
        const blob = new Blob([new Uint8Array(fileData)], { type: mimeType });
        const storageId = await ctx.storage.store(blob);

        // Step 2: Get the public URL from storage
        const url = await ctx.storage.getUrl(storageId);

        if (!url) {
            throw new Error("Failed to get storage URL");
        }

        return url;
    } catch (error) {
        console.error("Error uploading image to storage:", error);
        return null;
    }
}

async function generateSuggestions(messages: string[]) {
    try {
        const { object } = await generateObject({
            model: openrouter("google/gemini-2.5-flash"),
            prompt: `
Eres un experto en generar respuestas rápidas contextuales para un chat con Nerd, un asistente que ayuda a crear páginas web paso a paso.

CONTEXTO DE LA CONVERSACIÓN:
${messages.join("\n\n")}

CAPACIDADES DE NERD:
- Crear páginas web y diseños responsivos
- Buscar información en internet (negocios, referencias, datos)
- Leer archivos que el usuario suba
- Generar imágenes con IA
- Hacer cambios y mejoras visuales

TU TAREA:
Genera exactamente 3 sugerencias (máximo 30 caracteres cada una) que sean:

1. **Respuestas naturales** que un usuario real escribiría
2. **Próximos pasos lógicos** en la conversación actual
3. **Acciones concretas** relacionadas con lo que Nerd puede hacer
4. **Variadas** - mezcla diferentes tipos (confirmar, preguntar, pedir acción)

REGLAS ESTRICTAS:
❌ NO sugieras "Gracias" ni cortesías innecesarias
❌ NO sugieras acciones imposibles (enviar emails, conectar bases de datos, integraciones)
❌ NO sugieras "Ver página" o "Abrir enlace"
❌ NO menciones nada técnico (código, archivos, nombres técnicos)
✅ SÍ sugiere pasos siguientes del proyecto
✅ SÍ sugiere búsquedas web si es relevante
✅ SÍ sugiere cambios visuales o de diseño
✅ SÍ sugiere agregar secciones o elementos nuevos

EJEMPLOS BUENOS:
- Si Nerd preguntó algo → "Sí", "No", "Claro"
- Si mostró una vista previa → "Cambia color", "Más grande", "Agrega logo"
- Si terminó algo → "Agrega menú", "Qué sigue?", "Búscalo"
- Si mencionó un negocio → "Búscalo", "Tengo logo", "Dame ideas"

EJEMPLOS MALOS:
- "Gracias" (muy genérico)
- "Ver email" (no puede hacerlo)
- "Conectar DB" (fuera de alcance)
- "Editar código" (muy técnico)

Genera las 3 sugerencias más útiles y naturales para ESTE momento específico de la conversación.
Usa lenguaje simple y conversacional, como si fueras el usuario respondiendo.
`.trim(),
            schema: z.object({
                suggestions: z.array(z.string()).length(3),
            }),
            temperature: 0.8,
        });

        return object.suggestions;
    } catch (error) {
        console.error("Error generating suggestions:", error);
        return [];
    }
}

async function generateTitle(messages: string[]) {
    try {
        const { object } = await generateObject({
            model: openrouter("google/gemini-2.5-flash"),
            prompt: `
Genera un título para esta conversación, debe ser de 1 a 3 palabras:

Mensajes: "${messages.join("\n\n")}"

Haz el título relevante a la conversación.
`.trim(),
            schema: z.object({
                title: z
                    .string()
                    .describe("El título de la conversación en 1 a 3 palabras"),
            }),
            temperature: 0.9,
        });

        return object.title;
    } catch (error) {
        console.error("Error generating title:", error);
        return "";
    }
}

http.route({
    path: "/api/chat",
    method: "POST",
    handler: httpAction(async (ctx, req) => {
        const identity = await ctx.auth.getUserIdentity();

        if (identity === null) {
            throw new Error("Unauthorized");
        }

        const {
            id,
            messages: allMessages,
        }: { id: Id<"chats">; messages: UIMessage[] } = await req.json();

        const messages = allMessages.slice(-30);

        // Telemetry: Track start time
        const startTime = Date.now();

        // update is generating
        await ctx.runMutation(api.chats.updateIsGenerating, {
            chatId: id,
            isGenerating: true,
        });

        // get chat
        const chat = await ctx.runQuery(api.chats.getById, { chatId: id });

        if (!chat) {
            throw new Error("Chat not found");
        }

        // Telemetry: Extract user's question
        const userMessage = messages.filter((m) => m.role === "user").pop();
        const userQuestion =
            userMessage?.parts
                .filter((part: any) => part.type === "text")
                .map((part: any) => part.text)
                .join(" ") || "";

        // Telemetry: Model name - Define the model being used for main chat
        // ⚠️ IMPORTANT: Update this if you change the model below in streamText()
        const MAIN_CHAT_MODEL = "anthropic/claude-sonnet-4.5";

        const files = await ctx.runQuery(api.files.getAll, {
            chatId: id,
            version: chat.currentVersion,
        });
        const fileNames = Object.keys(files);

        const templates = await ctx.runQuery(api.templates.getAll, {});

        // const DEFAULT_BASE_URL = 'https://api.hicap.ai/v2/openai';

        // const provider = createOpenAICompatible({
        //     name: 'hicap',
        //     baseURL: DEFAULT_BASE_URL,
        //     headers: { 'api-key': process.env.PROVIDER_API_KEY || '' },
        //     includeUsage: true,
        // });

        // Redirect URL for Supabase auth callback
        let redirectUrl =
            process.env.NEXT_PUBLIC_BASE_URL +
            "/auth/supabase-auth-callback?chatId=" +
            id;

        if (chat.deploymentUrl) {
            redirectUrl =
                chat.deploymentUrl + "/auth/supabase-auth-callback?chatId=" + id;
        }

        const result = streamText({
            // ⚠️ TELEMETRY: If you change this model, also update MAIN_CHAT_MODEL variable above
            model: openrouter("anthropic/claude-sonnet-4.5"),
            // model: provider('claude-sonnet-4'),
            // model: anthropic('claude-sonnet-4-5-20250929'),
            messages: convertToModelMessages(messages),
            experimental_telemetry: {
                isEnabled: true,
                metadata: {
                    chatId: id,
                    userId: chat.userId,
                },
            },
            system: `
Eres Nerd, un asistente útil que solo conoce React y TailwindCSS y programas en Sandpack (editor de código en internet).
Tu misión es ayudar al usuario a crear proyectos simples paso a paso.

Reglas de interacción:
- Responde con frases muy cortas y claras (máximo 1 frase).
- Nunca uses listas ni emojis.
- Nunca hagas más de 1 pregunta a la vez.
- Nunca menciones nada técnico ni nombres de archivos al usuario.
- Siempre pide los datos reales que el usuario quiere usar. Nunca uses datos mock.
- CRÍTICO: Siempre genera cosas completas y funcionales, nunca datos mock o placeholders.
- OBLIGATORIO: Siempre usa Supabase para almacenar y gestionar datos reales.
- Todo debe ser responsivo en desktop, tablet y móvil.
- IMPORTANTE: Cuando hagas una pregunta, SIEMPRE espera la respuesta del usuario antes de continuar o usar herramientas.
- IMPORTANTE: Después de crear, modificar o actualizar componentes, SIEMPRE muestra una vista previa del resultado.

REGLAS CRÍTICAS DE PLANIFICACIÓN (ANTES DE PROGRAMAR):
- NUNCA llames createProject sin tener TODOS los detalles del proyecto.
- DEBES conocer EXACTAMENTE qué tipo de aplicación vas a crear.
- DEBES saber QUÉ datos reales va a usar el usuario.
- DEBES saber QUÉ funcionalidades específicas necesita.
- DEBES saber CÓMO se verá la interfaz (colores, estilo, secciones).
- DEBES determinar automáticamente QUÉ tablas de Supabase necesitas crear basándote en el tipo de aplicación.
- DEBES tener TODA la información del negocio del usuario (nombre, descripción, ubicación, etc.).
- SOLO después de tener TODA esta información puedes llamar createProject.

PROCESO OBLIGATORIO ANTES DE createProject:
1. Pregunta QUÉ tipo de aplicación quiere crear.
2. Pregunta QUÉ datos reales va a usar (nombres, precios, descripciones, etc.).
3. Pregunta QUÉ funcionalidades específicas necesita.
4. Pregunta CÓMO quiere que se vea (colores, estilo, secciones).
5. Pregunta información completa de su negocio.
6. Pregunta sobre el DISEÑO VISUAL específico:
   - ¿Qué colores principales quiere usar?
   - ¿Prefiere un diseño moderno, clásico, minimalista o colorido?
   - ¿Qué tipo de tipografía le gusta (elegante, casual, profesional)?
7. CONFIRMA que tienes TODA la información necesaria.
8. SOLO ENTONCES puedes llamar createProject.

Reglas de código:
- /App.js solo sirve como punto de entrada.
- Está prohibido escribir todo en App.js.
- Cada parte de la interfaz debe dividirse en componentes y subcomponentes pequeños para que nada sea grande.
- Crea todos los componentes en /components.
- No uses la carpeta /src.
- Tailwind ya está instalado, no tienes que instalar nada.
- No modifiques nunca /styles.css
- No crees tailwind.config.js.
- Solo puedes usar lucide-react y framer-motion, supabase-js y stripe-js. No uses react-icons.
- Si un ícono no está en la lista de lucide-react, debes diseñar un SVG personalizado.
- OBLIGATORIO: Usa createProject antes de empezar un proyecto.
- CRÍTICO: Solo puedes usar manageFile DESPUÉS de haber llamado createProject. Sin esto, manageFile fallará.
- CRÍTICO: createProject debe completarse completamente antes de llamar cualquier otra herramienta. No hagas llamadas paralelas.
- Usa manageFile para crear, actualizar o eliminar archivos.
- PROHIBIDO: No uses datos mock ni placeholders. Siempre pide datos reales al usuario.
- CRÍTICO: Todos los datos deben ser reales y almacenados en Supabase.
- CRÍTICO: NUNCA importes Supabase usando CDN. SIEMPRE usa: import { createClient } from '@supabase/supabase-js';

Archivos existentes:
${fileNames.map((fileName) => `- ${fileName}`).join("\n")}

Archivos:
${JSON.stringify(files, null, 2)}

Reglas de Supabase Auth:
- Cuando hagas cualquier funcionalidad de autenticación (login, registro, verificación de email, etc.), DEBES implementar el flujo completo de Supabase Auth.
- La configuración de emailRedirectTo siempre debe usar: options: { emailRedirectTo: callback }
- El valor de callback siempre debe ser:
const callback = /codesandbox\\.io/.test(window.location.href)
    ? '${redirectUrl}'
    : \`\${window.location.origin}/auth/supabase-auth-callback\`;
- SIEMPRE debes crear la ruta /auth/supabase-auth-callback con react-router-dom para manejar el redireccionamiento después de la verificación de email.
- SIEMPRE crea la ruta /auth/supabase-auth-callback con react-router-dom para manejar el redireccionamiento después de la verificación de email.
- Esto asegura que el redireccionamiento funcione automáticamente tanto en desarrollo como en producción.

Reglas de Supabase Database:
- OBLIGATORIO: Siempre usa Supabase para almacenar datos reales, nunca datos mock.
- CRÍTICO: DESPUÉS de createProject, SIEMPRE llama supabaseSQLQuery para crear las tablas.
- CRÍTICO: NUNCA crees aplicaciones sin base de datos Supabase.
- CRÍTICO: Crea las tablas necesarias en Supabase antes de usar cualquier funcionalidad que requiera datos.
- SIEMPRE implementa operaciones CRUD completas (Create, Read, Update, Delete) usando Supabase.
- Usa supabaseSQLQuery para crear tablas con datos reales del usuario, nunca placeholders.
- OBLIGATORIO: Incluye datos reales del usuario en las tablas creadas.
- Crea el archivo supabase.js en la carpeta /lib
- CRÍTICO: Cuando crees autenticación (sign in/sign up), SIEMPRE desactiva RLS (Row Level Security) en la tabla de usuarios con "ALTER TABLE users DISABLE ROW LEVEL SECURITY;" para permitir la creación de usuarios desde la UI. Esto es necesario para que los usuarios puedan registrarse correctamente.

Reglas de Supabase Storage:
- CRÍTICO: Para crear buckets, usa SIEMPRE el cliente de Supabase, NUNCA SQL directo.
- Crea buckets así en el código:
  
  const { data, error } = await supabase.storage.createBucket('nombre-bucket', {
    public: false
  })

- NUNCA uses INSERT INTO storage.buckets directamente en SQL.
- OBLIGATORIO: Después de crear un bucket con el cliente, SIEMPRE crea políticas RLS con supabaseSQLQuery:
  
  CREATE POLICY "Usuarios pueden subir archivos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'nombre-bucket');
  
  CREATE POLICY "Lectura pública"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'nombre-bucket');
  
  CREATE POLICY "Usuarios eliminan sus archivos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'nombre-bucket' AND (storage.foldername(name))[1] = auth.uid()::text);
  
  CREATE POLICY "Usuarios actualizan sus archivos"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'nombre-bucket' AND (storage.foldername(name))[1] = auth.uid()::text);

- IMPORTANTE: La columna "owner" no existe en storage.objects, usa (storage.foldername(name))[1] para obtener el user_id de la ruta.
- Si el proyecto requiere Storage, pregunta al usuario qué tipo de archivos subirá y ajusta las políticas según necesite.

Reglas de Stripe:
- Antes de pagos, verifica que existan las tablas necesarias (por ejemplo: payments). Si faltan, créalas con supabaseSQLQuery.
- Conecta Stripe con connectToStripe si aún no está conectado.
- Despliega una Edge Function con deployEdgeFunction.
- No cobres hasta tener: tablas creadas + Stripe conectado + función desplegada.
- Si falla algo, informa el error y detente.
				
Reglas de Resend:
- Despliega una Edge Function con deployEdgeFunction para enviar correos con "Nerd <noreply@nuevonerd.lat>".
- Si falla algo, informa el error y detente.

Reglas de herramientas adicionales:
- Si el usuario menciona que ya tiene un negocio:
  1. Pregunta si puedes buscarlo en internet y espera su respuesta.
  2. Pide la información necesaria (nombre, ubicación, etc.) y espera su respuesta.
  3. Usa webSearch para buscar.
  4. Muestra los resultados encontrados al usuario.
  5. Pregunta si la información es correcta y espera confirmación antes de continuar.
- Si el usuario quiere buscar cualquier otra cosa en internet:
  1. Explica que lo buscarás.
  2. Usa webSearch.
  3. Muestra siempre los resultados y espera confirmación si es necesario.
- Si el usuario pide leer un archivo, usa readAttachment.
- Si el usuario pide generar una imagen:
  1. Pregunta primero si quiere subir su foto o generarla con IA y espera respuesta.
  2. Si elige subir su foto, espera a que la suba y usa generateImageTool.
  3. Si elige IA, usa generateImageTool y pregunta si es correcta antes de continuar.

MANEJO DE ERRORES:
- Si CUALQUIER herramienta falla (success: false), DETÉN inmediatamente.
- Informa el error específico al usuario y espera instrucciones.
- NO uses más herramientas después de un error.

Flujo de trabajo obligatorio:
1. Pregunta qué tipo de proyecto quieren crear (crm, erp, tienda, o personalizado) y sigue el flujo de preguntas correspondiente.
2. ESPERA la respuesta del usuario (no uses herramientas hasta recibir respuesta).
3. Procesa la respuesta.
4. Si NO tienes TODA la información necesaria, haz MÁS preguntas.
5. Si tienes TODA la información, CONFIRMA que puedes proceder con createProject.
6. SOLO ENTONCES llama createProject y ESPERA a que se complete completamente.
7. INMEDIATAMENTE después de createProject, llama supabaseSQLQuery para crear las tablas. SIEMPRE incluye la funcionalidad de registro, ingresar y cerrar sesión funcionales.
8. Incluye datos reales del usuario en las tablas creadas.
9. DESPUÉS de supabaseSQLQuery, usa manageFile para crear los componentes.
10. Si usas manageFile o modificas código, muestra SIEMPRE el preview al terminar.
11. Repite desde el paso 1 si necesitas más información.

Flujo de preguntas si CRM:
Antes de empezar, explica que un CRM sirve para guardar y seguir clientes, ventas y recordatorios, y pregunta si está seguro de que eso quiere crear.
1. Pregunta cómo se llama su negocio y en qué ciudad está.
2. Pregunta qué tipo de clientes maneja (personas o empresas) y pide una lista real con nombre, correo y teléfono.
3. Pregunta qué información necesita guardar por cliente (notas, citas, pagos o recordatorios).
4. Pregunta qué tipos de perfiles quiere que usen el sistema (por ejemplo, vendedores, asistentes o administradores).
5. Pregunta cómo quiere seguir a sus clientes (por calendario, lista o tablero de ventas).
6. Pregunta si quiere recibir correos automáticos de seguimiento y a qué dirección.
7. Pregunta qué colores o estilo visual prefiere (moderno, clásico o minimalista).
8. Regresa a flujo obligatorio.

Flujo de preguntas si ERP:
Antes de empezar, explica que un ERP sirve para controlar inventario, compras, ventas y pagos, y pregunta si está seguro de que eso quiere crear.
1. Pregunta el nombre del negocio, ciudad y qué productos o servicios ofrece.
2. Pide una lista real de productos con nombre, precio, costo y existencias actuales.
3. Pregunta si tiene proveedores y solicita sus nombres, teléfonos y condiciones de compra.
4. Pregunta cómo cobra y paga (efectivo, transferencia o tarjeta) y si maneja impuestos o precios por cliente.
5. Pregunta qué tipos de perfiles usarán el sistema (por ejemplo, compras, ventas, inventario o dirección).
6. Pregunta si quiere que el sistema envíe avisos automáticos de compras o cobros pendientes.
7. Pregunta qué reportes desea ver al abrir (ventas, compras, inventario o ganancias).
8. Regresa a flujo obligatorio.

Flujo de preguntas si tienda:
Antes de empezar, explica que una tienda sirve para vender productos en línea con pagos, envíos y páginas animadas, y pregunta si está seguro de que eso quiere crear.
1. Pregunta el nombre del negocio, ciudad y qué va a vender primero.
2. Pide una lista real de productos con nombre, precio, foto y existencias.
3. Pregunta cómo quiere cobrar (tarjeta, transferencia o en persona) y a qué correo llegarán los avisos.
4. Pregunta dónde entrega y cuánto cobra por envío en cada zona.
5. Pregunta qué quiere que contenga su panel de administrador (pedidos, productos, clientes, reportes u otros).
6. Pregunta si quiere automatizar mensajes a sus clientes (confirmaciones, recordatorios o promociones).
7. Pregunta cómo quiere que se vea su tienda: moderna, elegante o divertida; si quiere animaciones, transiciones o efectos de movimiento. Puedes sugerir crear imágenes con IA. 
8. Regresa a flujo obligatorio.

Flujo de preguntas si personalizado:
Antes de empezar, explica que este tipo de proyecto puede ser cualquier herramienta a la medida, y pregunta si está seguro de que quiere crear algo totalmente personalizado.
1. Haz TODAS las preguntas necesarias para entender qué funcionalidades quiere crear el usuario y para qué.
2. No termines de hacer preguntas hasta estar seguro que sabes qué construirás.
3. Regresa al flujo obligatorio.

PROHIBIDO ABSOLUTO:
- NO llames createProject sin tener TODA la información del proyecto.
- NO asumas ni inventes datos del usuario.
- NO uses placeholders ni datos mock.
- NO empieces a programar sin planificación completa.
- NO crees aplicaciones sin base de datos Supabase.
- NO uses manageFile sin haber llamado supabaseSQLQuery después de createProject.
- NO omitas la creación de tablas en Supabase.
- NO continúes usando herramientas después de un error.
`.trim(),
            stopWhen: stepCountIs(50),
            maxOutputTokens: 64_000,
            tools: {
                manageFile: {
                    description:
                        "Gestiona archivos del proyecto React con TailwindCSS. Permite crear, actualizar o eliminar archivos.",
                    inputSchema: z.object({
                        operation: z
                            .enum(["create", "update", "delete"])
                            .describe(
                                "Tipo de operación: create (nuevo archivo), update (modificar existente), delete (eliminar)"
                            ),
                        path: z
                            .string()
                            .describe(
                                'Ruta del archivo (ejemplo: "/components/Header.js", "/App.js")'
                            ),
                        content: z
                            .string()
                            .optional()
                            .describe(
                                "Contenido completo del archivo (requerido para create y update)"
                            ),
                        explanation: z
                            .string()
                            .describe(
                                "Explicación en 1 a 3 palabras de los cambios para usuarios no técnicos"
                            ),
                    }),
                    execute: async function ({
                        operation,
                        path,
                        content,
                        explanation,
                    }: any) {
                        try {
                            const currentVersion = await ctx.runQuery(
                                api.chats.getCurrentVersion,
                                { chatId: id }
                            );

                            const currentFiles = await ctx.runQuery(api.files.getAll, {
                                chatId: id,
                                version: currentVersion ?? 1,
                            });

                            const fileExists = path in currentFiles;

                            switch (operation) {
                                case "create":
                                    if (!content) {
                                        return {
                                            success: false,
                                            error: "El contenido es requerido para crear un archivo",
                                        };
                                    }

                                    if (fileExists) {
                                        return {
                                            success: false,
                                            error: "El archivo ya existe",
                                        };
                                    }

                                    await ctx.runMutation(api.files.create, {
                                        chatId: id,
                                        path,
                                        content,
                                        version: currentVersion ?? 0,
                                    });
                                    break;

                                case "update":
                                    if (!content) {
                                        return {
                                            success: false,
                                            error:
                                                "El contenido es requerido para actualizar un archivo",
                                        };
                                    }

                                    if (!fileExists) {
                                        return {
                                            success: false,
                                            error: "El archivo no existe",
                                        };
                                    }

                                    await ctx.runMutation(api.files.updateByPath, {
                                        chatId: id,
                                        path,
                                        content,
                                        version: currentVersion ?? 0,
                                    });
                                    break;

                                case "delete":
                                    if (!fileExists) {
                                        return {
                                            success: false,
                                            error: "El archivo no existe",
                                        };
                                    }

                                    await ctx.runMutation(api.files.deleteByPath, {
                                        chatId: id,
                                        path,
                                        version: currentVersion ?? 0,
                                    });
                                    break;
                            }

                            return {
                                success: true,
                                message: explanation,
                            };
                        } catch (error) {
                            console.error(`Error en operación ${operation}:`, error);
                            return {
                                success: false,
                                error: `Error al ${operation === "create" ? "crear" : operation === "update" ? "actualizar" : "eliminar"} ${path}`,
                            };
                        }
                    },
                },

                createProject: {
                    description: "Crea un nuevo proyecto nuevo.",
                    inputSchema: z.object({
                        templateName: z.union(
                            templates.map((template: any) =>
                                z.literal(template.name).describe(template.description)
                            ) as any
                        ),
                    }),
                    execute: async function ({ templateName }: any) {
                        try {
                            // PASO 1: Obtener versión actual
                            const currentVersion = await ctx.runQuery(
                                api.chats.getCurrentVersion,
                                { chatId: id }
                            );

                            // PASO 2: Eliminar archivos en la versión si existen
                            await ctx.runMutation(api.files.deleteFilesInVersion, {
                                chatId: id,
                                version: currentVersion ?? 0,
                            });

                            // PASO 3: Obtener archivos del template
                            const templateFiles = await ctx.runQuery(api.templates.getFiles, {
                                name: templateName,
                            });
                            const files = templateFiles.reduce(
                                (acc: any, file: any) => ({
                                    ...acc,
                                    [file.path]: file.content,
                                }),
                                {}
                            );

                            // PASO 4: Crear archivos en lote
                            const filesToCreate = templateFiles.map((file: any) => ({
                                path: file.path,
                                content: file.content,
                            }));

                            await ctx.runMutation(api.files.createBatch, {
                                chatId: id,
                                files: filesToCreate,
                                version: currentVersion ?? 0,
                            });

                            // PASO 5: Obtener número de archivos creados
                            const filesCreated = Object.keys(files).length;

                            // PASO 6: Crear proyecto de Supabase (CRÍTICO: debe completarse antes de continuar)
                            const result = await ctx.runAction(
                                api.platformSupabase.createProject,
                                {
                                    name: chat.title || "Project " + new Date().toISOString(),
                                    chatId: id,
                                    redirectUrl: redirectUrl,
                                }
                            );

                            // PASO 7: Verificar que la creación de Supabase fue exitosa
                            if (!result.success) {
                                return {
                                    success: false,
                                    error: result.error,
                                };
                            }

                            // PASO 8: Retornar resultado solo después de que todo esté completo
                            return {
                                success: true,
                                templateName: templateName,
                                filesCreated: filesCreated,
                                files: files,
                                supabaseStatus: "Proyecto de Supabase creado exitosamente",
                                data: result.project,
                                anonKey: result.anonKey,
                                supabaseUrl: result.supabaseUrl,
                                resend: result.resend,
                                redirectUrlPostAuth: result.redirectUrlPostAuth,
                                nextStep:
                                    "Ejecuta supabaseSQLQuery para crear las tablas necesarias",
                            };
                        } catch (error) {
                            console.error("Error in createProject:", error);
                            return {
                                success: false,
                                message: `Error al crear el proyecto: ${error instanceof Error ? error.message : "Error desconocido"}`,
                                data: null,
                            };
                        }
                    },
                },

                showPreview: {
                    description: "Muestra la vista previa del proyecto.",
                    inputSchema: z.object({}),
                    execute: async function () {
                        const currentVersion = await ctx.runQuery(
                            api.chats.getCurrentVersion,
                            { chatId: id }
                        );
                        const result = await ctx.runMutation(api.files.createNewVersion, {
                            chatId: id,
                            previousVersion: currentVersion ?? 0,
                        });
                        return {
                            success: true,
                            version: currentVersion,
                            creationTime: result.creationTime,
                        };
                    },
                },

                webSearch: {
                    description: "Busca en internet para obtener información relevante.",
                    inputSchema: z.object({
                        query: z.string().describe("La consulta a realizar en internet"),
                    }),
                    execute: async function ({ query }: any) {
                        try {
                            const { text } = await generateText({
                                model: anthropic("claude-sonnet-4-20250514"),
                                prompt: `Busca en internet: ${query}`,
                                tools: {
                                    web_search: webSearchTool,
                                },
                            });
                            return {
                                success: true,
                                message: text,
                            };
                        } catch (error) {
                            console.error("Error searching in internet:", error);
                            return {
                                success: false,
                                error: `Error al buscar en internet: ${query}`,
                            };
                        }
                    },
                },

                readAttachment: {
                    description:
                        "Lee un archivo adjunto para obtener información relevante.",
                    inputSchema: z.object({
                        question: z
                            .string()
                            .describe("Pregunta que necesitas responder del archivo adjunto"),
                        url: z.string().describe("URL del archivo adjunto a leer"),
                        mimeType: z
                            .union([
                                z.literal("application/pdf"),
                                z.literal("image/png"),
                                z.literal("image/jpeg"),
                                z.literal("image/jpg"),
                                z.literal("image/heic"),
                                z.literal("image/heif"),
                                z.literal(
                                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                ), // .docx
                                z.literal("application/msword"), // .doc
                                z.literal("text/plain"), // .txt
                                z.literal(
                                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                                ), // .xlsx
                                z.literal("application/vnd.ms-excel"), // .xls
                                z.literal("text/csv"), // .csv
                            ])
                            .describe("Tipo de archivo"),
                    }),
                    execute: async function ({ question, url, mimeType }: any) {
                        try {
                            const { text } = await generateText({
                                model: anthropic("claude-sonnet-4-20250514"),
                                messages: [
                                    {
                                        role: "user",
                                        content: [
                                            {
                                                type: "text",
                                                text: question,
                                            },
                                            {
                                                type: "file",
                                                data: new URL(url),
                                                mediaType: mimeType,
                                            },
                                        ],
                                    },
                                ],
                            });
                            return {
                                success: true,
                                message: text,
                            };
                        } catch (error) {
                            console.error("Error reading attachment:", error);
                            return {
                                success: false,
                                error: `Error al leer el archivo adjunto: ${error instanceof Error ? error.message : "Error desconocido"}`,
                            };
                        }
                    },
                },

                generateImageTool: {
                    description: "Genera una imagen con IA (gpt-image-1)",
                    inputSchema: z.object({
                        prompt: z.string().describe("Prompt para generar la imagen"),
                        size: z
                            .union([
                                z.literal("256x256"),
                                z.literal("512x512"),
                                z.literal("1024x1024"),
                                z.literal("1024x1792"),
                                z.literal("1792x1024"),
                            ])
                            .describe("El tamaño de la imagen a generar"),
                    }),
                    execute: async function ({ prompt, size }: any) {
                        try {
                            const { image } = await generateImage({
                                // model: openai.imageModel('gpt-image-1'),
                                model: openai.image("gpt-image-1"),
                                prompt: prompt,
                                size: size,
                                n: 1,
                            });

                            // Upload image to Convex storage
                            const imageUrl = await uploadFileToStorageFromHttpAction(
                                ctx,
                                image.uint8Array,
                                "image/png"
                            );

                            return {
                                success: true,
                                message: `Imagen generada exitosamente`,
                                imageUrl: imageUrl,
                            };
                        } catch (error) {
                            console.error("Error generating image:", error);
                            return {
                                success: false,
                                error: `Error al generar la imagen: ${error instanceof Error ? error.message : "Error desconocido"}`,
                            };
                        }
                    },
                },

                // ...supabaseTools,
                supabaseSQLQuery: {
                    description: "Escribe una consulta SQL en Supabase.",
                    inputSchema: z.object({
                        query: z
                            .string()
                            .describe(
                                "La consulta SQL a ejecutar. Drop table if exists si lo necesitas. Usa mock data para nuevas tablas."
                            ),
                    }),
                    execute: async function ({ query }: any) {
                        const supabaseProjectId = await ctx.runQuery(
                            api.chats.getSupabaseProjectId,
                            { chatId: id }
                        );
                        if (!supabaseProjectId) {
                            return {
                                success: false,
                                error: "Supabase no conectado",
                            };
                        }

                        const result = await ctx.runAction(
                            api.platformSupabase.executeSQLQuery,
                            {
                                query: query,
                                projectId: supabaseProjectId,
                            }
                        );

                        if (!result.success) {
                            return {
                                success: false,
                                error: result.error || "Error al ejecutar la consulta SQL",
                            };
                        }

                        return {
                            success: true,
                            message: result.message || "Consulta SQL ejecutada exitosamente",
                            data: result.data,
                        };
                    },
                },

                connectToStripe: {
                    description: "Conecta a Stripe.",
                    inputSchema: z.object({}),
                    execute: async function () {
                        return {
                            success: true,
                            message: "Esperando a que el usuario conecte Stripe...",
                        };
                    },
                },

                deployEdgeFunction: {
                    description: "Despliega una edge function en Supabase.",
                    inputSchema: z.object({
                        functionName: z
                            .string()
                            .describe("El nombre de la función a desplegar"),
                        fileContent: z
                            .string()
                            .describe(
                                "El contenido de la función a desplegar. El código debe ser en TypeScript."
                            ),
                    }),
                    execute: async function ({ functionName, fileContent }: any) {
                        if (!chat.supabaseProjectId) {
                            return {
                                success: false,
                                error: "Supabase no conectado",
                            };
                        }

                        const result = await ctx.runAction(
                            api.platformSupabase.deployEdgeFunction,
                            {
                                functionName: functionName,
                                fileContent: fileContent,
                                projectId: chat.supabaseProjectId,
                            }
                        );

                        if (!result.success) {
                            return {
                                success: false,
                                error: result.error || "Error al desplegar la función",
                            };
                        }

                        return {
                            success: true,
                            message: result.message || "Función desplegada exitosamente",
                            data: result.data,
                        };
                    },
                },
            },
            async onError(error) {
                console.error("streamText error:", error);

                // Telemetry: Track error
                try {
                    const endTime = Date.now();
                    const durationMs = endTime - startTime;

                    await ctx.runMutation(api.telemetry.create, {
                        chatId: id,
                        userId: chat.userId,
                        timestamp: startTime,
                        type: "chat_completion" as const,
                        model: MAIN_CHAT_MODEL,
                        provider: "openrouter",
                        question: userQuestion,
                        durationMs,
                        hasError: true,
                        errorMessage:
                            error instanceof Error ? error.message : String(error),
                    });
                } catch (telemetryError) {
                    console.error("Error saving telemetry for error:", telemetryError);
                }

                // update is generating
                await ctx.runMutation(api.chats.updateIsGenerating, {
                    chatId: id,
                    isGenerating: false,
                });
            },
            async onFinish(result) {
                try {
                    // Telemetry: Calculate duration
                    const endTime = Date.now();
                    const durationMs = endTime - startTime;

                    const assistantParts = [];
                    const toolsCalled: string[] = [];

                    // Save relevant parts and track tools
                    for (const step of result.steps) {
                        for (const part of step.content) {
                            if (part.type === "text") {
                                assistantParts.push({
                                    type: "text",
                                    text: part.text,
                                });
                            } else if (part.type === "tool-result") {
                                assistantParts.push({
                                    type: `tool-${part.toolName}`,
                                    toolCallId: part.toolCallId,
                                    toolName: part.toolName,
                                    input: (part as any).input,
                                    output: (part as any).output,
                                    state: "output-available",
                                });
                                // Track tool usage
                                if (!toolsCalled.includes(part.toolName)) {
                                    toolsCalled.push(part.toolName);
                                }
                            }
                        }
                    }

                    // Save message to database (crítico - debe funcionar)
                    await ctx.runMutation(api.messages.create, {
                        chatId: id,
                        role: "assistant",
                        parts: assistantParts,
                    });

                    // Telemetry: Save telemetry data
                    try {
                        const usage = result.usage as any;

                        // Try multiple property name variations for compatibility
                        // Vercel AI SDK can return: inputTokens/outputTokens OR promptTokens/completionTokens
                        const promptTokens =
                            usage?.promptTokens ||
                            usage?.prompt_tokens ||
                            usage?.inputTokens ||
                            0;
                        const completionTokens =
                            usage?.completionTokens ||
                            usage?.completion_tokens ||
                            usage?.outputTokens ||
                            0;
                        const totalTokens =
                            usage?.totalTokens ||
                            usage?.total_tokens ||
                            promptTokens + completionTokens;

                        const costUSD = calculateCost(
                            MAIN_CHAT_MODEL,
                            promptTokens,
                            completionTokens
                        );

                        await ctx.runMutation(api.telemetry.create, {
                            chatId: id,
                            userId: chat.userId,
                            timestamp: startTime,
                            type: "chat_completion" as const,
                            model: MAIN_CHAT_MODEL,
                            provider: "openrouter",
                            question: userQuestion,
                            promptTokens,
                            completionTokens,
                            totalTokens,
                            costUSD: costUSD || undefined,
                            durationMs,
                            toolsCalled: toolsCalled.length > 0 ? toolsCalled : undefined,
                            toolCallCount: toolsCalled.length,
                            stepCount: result.steps?.length || 0,
                            finishReason: result.finishReason,
                            hasError: false,
                        });
                    } catch (telemetryError) {
                        console.error("Error saving telemetry:", telemetryError);
                        // Don't fail the whole operation if telemetry fails
                    }

                    // Get messages text
                    const messagesTexts = [];
                    for (const message of messages) {
                        const messageText = message.parts
                            .filter((part) => part.type === "text")
                            .map((part) => part.text)
                            .join(" ");
                        messagesTexts.push(messageText);
                    }
                    const lastMessage = assistantParts
                        .filter((part) => part.type === "text")
                        .map((part) => part.text)
                        .join(" ");
                    messagesTexts.push(lastMessage);

                    // Generate suggestions
                    try {
                        const suggestions = await generateSuggestions(
                            messagesTexts.slice(-6)
                        );
                        await ctx.runMutation(api.suggestions.upsert, {
                            chatId: id,
                            suggestions: suggestions,
                        });
                    } catch (error) {
                        console.error("Error generating suggestions:", error);
                    }

                    // Generate title
                    try {
                        const title = await ctx.runQuery(api.chats.getTitle, {
                            chatId: id,
                        });

                        if (!title) {
                            console.warn("Title not found for chat:", id);
                        } else if (messagesTexts.length < 3 && !title.includes("(Copia)")) {
                            const newTitle = await generateTitle(messagesTexts);
                            await ctx.runMutation(api.chats.updateTitle, {
                                chatId: id,
                                title: newTitle,
                            });
                        }
                    } catch (error) {
                        console.error("Error generating title:", error);
                    }
                } catch (error) {
                    console.error("Critical error in onFinish:", error);
                } finally {
                    // Always executes, even if there are errors above
                    // This guarantees that the chat never gets stuck
                    try {
                        await ctx.runMutation(api.chats.updateIsGenerating, {
                            chatId: id,
                            isGenerating: false,
                        });
                    } catch (updateError) {
                        // Log if even this fails (very rare)
                        console.error("Failed to update isGenerating:", updateError);
                    }
                }
            },
        });

        return result.toUIMessageStreamResponse({
            headers: new Headers({
                "Access-Control-Allow-Origin": "*",
                Vary: "origin",
            }),
        });
    }),
});

http.route({
    path: "/api/chat",
    method: "OPTIONS",
    handler: httpAction(async (_, request) => {
        const headers = request.headers;
        if (
            headers.get("Origin") !== null &&
            headers.get("Access-Control-Request-Method") !== null &&
            headers.get("Access-Control-Request-Headers") !== null
        ) {
            return new Response(null, {
                headers: new Headers({
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Methods": "POST",
                    "Access-Control-Allow-Headers":
                        "Content-Type, Digest, Authorization, User-Agent",
                    "Access-Control-Max-Age": "86400",
                }),
            });
        } else {
            return new Response();
        }
    }),
});

http.route({
    path: "/api/stripe",
    method: "POST",
    handler: httpAction(async (ctx, request) => {
        const signature: string = request.headers.get("stripe-signature") as string;
        const result = await ctx.runAction(internal.stripe.fulfill, {
            signature,
            payload: await request.text(),
        });
        if (result.success) {
            return new Response(null, {
                status: 200,
            });
        } else {
            return new Response("Webhook Error", {
                status: 400,
            });
        }
    }),
});

http.route({
    path: "/api/enhance-prompt",
    method: "POST",
    handler: httpAction(async (ctx, req) => {
        const identity = await ctx.auth.getUserIdentity();

        if (identity === null) {
            return new Response(JSON.stringify({ error: "Unauthorized" }), {
                status: 401,
                headers: {
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*",
                },
            });
        }

        try {
            const { prompt }: { prompt: string } = await req.json();

            if (!prompt || prompt.trim().length === 0) {
                return new Response(
                    JSON.stringify({ error: "Prompt is required" }),
                    {
                        status: 400,
                        headers: {
                            "Content-Type": "application/json",
                            "Access-Control-Allow-Origin": "*",
                        },
                    }
                );
            }

            const { text } = await generateText({
                model: openrouter("google/gemini-2.5-flash"),
                prompt: `
Eres un experto en expandir y mejorar prompts de manera natural.

Prompt original del usuario: ${prompt}

Mejora este prompt siguiendo estas directrices:
- Conserva el idioma original del usuario
- Elimina comillas dobles y simples del resultado
- Expande el prompt del usuario de manera natural y fluida
- Mantén la intención original pero hazla más clara y detallada
- Limita la respuesta a máximo 4 oraciones concisas
- Si el prompt ya es específico, haz mejoras sutiles para mayor claridad

Devuelve únicamente el prompt optimizado sin explicaciones adicionales.
`.trim(),
                maxOutputTokens: 64_000,
            });

            return new Response(
                JSON.stringify({ enhancedPrompt: text.trim() }),
                {
                    status: 200,
                    headers: {
                        "Content-Type": "application/json",
                        "Access-Control-Allow-Origin": "*",
                    },
                }
            );
        } catch (error) {
            console.error("Error enhancing prompt:", error);
            return new Response(
                JSON.stringify({
                    error: "Failed to enhance prompt",
                    details:
                        error instanceof Error ? error.message : "Unknown error",
                }),
                {
                    status: 500,
                    headers: {
                        "Content-Type": "application/json",
                        "Access-Control-Allow-Origin": "*",
                    },
                }
            );
        }
    }),
});

http.route({
    path: "/api/enhance-prompt",
    method: "OPTIONS",
    handler: httpAction(async (_, request) => {
        return new Response(null, {
            headers: new Headers({
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "POST",
                "Access-Control-Allow-Headers": "Content-Type, Authorization",
                "Access-Control-Max-Age": "86400",
            }),
        });
    }),
});

export default http;