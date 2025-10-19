import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { action, ActionCtx, internalAction, internalMutation } from "./_generated/server";

async function fetchWithAuth(
    ctx: ActionCtx,
    url: string,
    options: RequestInit,
    redirectUri: string = process.env.NEXT_PUBLIC_BASE_URL + '/auth/supabase-callback'
): Promise<Response> {
    const user = await ctx.runQuery(api.users.getUserInfo, {});

    const supabaseAccessToken = process.env.SUPABASE_ACCESS_TOKEN;

    if (!supabaseAccessToken) {
        throw new Error("Supabase access token is required");
    }

    // First attempt with current token
    const authOptions = {
        ...options,
        headers: {
            ...options.headers,
            Authorization: `Bearer ${supabaseAccessToken}`,
        },
    };

    const response = await fetch(url, authOptions);

    return response;
}

export const deleteProject = action({
    args: {
        projectId: v.string(),
    },
    handler: async (ctx, args): Promise<any> => {
        const user = await ctx.runQuery(api.users.getUserInfo, {});

        if (!user) {
            throw new Error("User not found");
        }

        if (!args.projectId) {
            throw new Error("Project ID is required");
        }

        const response = await fetchWithAuth(ctx, `https://api.supabase.com/v1/projects/${args.projectId}`, {
            method: 'DELETE',
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Supabase API error:', errorText);
            return {
                success: false,
                error: errorText,
            };
        }

        return { success: true };
    },
});

export const deleteProjectInternal = internalAction({
    args: {
        projectId: v.string(),
    },
    handler: async (ctx, args): Promise<any> => {
        if (!args.projectId) {
            throw new Error("Project ID is required");
        }

        const response = await fetchWithAuth(ctx, `https://api.supabase.com/v1/projects/${args.projectId}`, {
            method: 'DELETE',
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Supabase API error:', errorText);
            return {
                success: false,
                error: errorText,
            };
        }

        return { success: true };
    },
});

export const createProject = action({
    args: {
        name: v.string(),
        chatId: v.id("chats"),
        redirectUrl: v.string(),
    },
    handler: async (ctx, args): Promise<any> => {
        const user = await ctx.runQuery(api.users.getUserInfo, {});

        if (!user) {
            throw new Error("User not found");
        }

        const dbPass = args.name + '-' + new Date().toISOString();
        const organizationId = process.env.SUPABASE_ORGANIZATION_SLUG;
        const region = 'us-east-1';

        const result = await fetchWithAuth(ctx, 'https://api.supabase.com/v1/projects', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                name: dbPass,
                db_pass: dbPass,
                organization_id: organizationId,
                region: region,
            }),
        });

        if (!result.ok) {
            const errorText = await result.text();
            console.error('Supabase API error:', errorText);
            return {
                success: false,
                error: errorText,
                project: null,
            }
        }

        const project = await result.json();

        // Wait for project to be ready before proceeding
        // console.log('Waiting for project to be ready...');
        const { success: projectReady, error: projectError } = await waitForProjectReady(ctx, project.id);

        if (!projectReady) {
            console.error('Project not ready:', projectError);
            return {
                success: false,
                error: projectError,
                project: null,
            };
        }

        // console.log('Project is ready, proceeding with setup...');

        await ctx.runMutation(api.chats.updateSupabaseProjectIdForChat, {
            chatId: args.chatId,
            supabaseProjectId: project.id,
        });

        const { anonKey } = await ctx.runAction(api.platformSupabase.getSupabaseAnonKey, {
            projectId: project.id,
        });

        const supabaseUrl = `https://${project.id}.supabase.co`;

        const { success: saveResendKeyInSecretsSuccess } = await ctx.runAction(api.platformSupabase.saveResendKeyInSecrets, {
            projectId: project.id,
        });

        if (!saveResendKeyInSecretsSuccess) {
            return {
                success: false,
                error: 'Error al guardar la clave de Resend en Supabase',
            }
        }

        const { success: saveRedirectUrlSuccess } = await ctx.runAction(api.platformSupabase.saveRedirectUrl, {
            redirectUrl: args.redirectUrl,
            projectId: project.id,
        });

        if (!saveRedirectUrlSuccess) {
            return {
                success: false,
                error: 'Error al guardar la URL de redirección en Supabase',
            }
        }

        if (user.plan === "free" && user.role !== "admin") {
            await ctx.runMutation(api.chats.updateSupabaseProjectDeletionDate, {
                chatId: args.chatId,
                // supabaseProjectDeletionDate: Date.now() + 1000 * 60 * 5, // 5 minutes
                supabaseProjectDeletionDate: Date.now() + 1000 * 60 * 60 * 24 * 3, // 3 days
            });
        }

        return {
            success: true,
            project: project,
            anonKey: anonKey,
            supabaseUrl: supabaseUrl,
            resend: 'Clave de Resend (RESEND_API_KEY) guardada en Supabase secrets exitosamente',
            redirectUrlPostAuth: process.env.NEXT_PUBLIC_BASE_URL + "/auth/supabase-auth-callback?chatId=" + args.chatId,
            error: null,
        }
    },
});

export const getSupabaseAnonKey = action({
    args: {
        projectId: v.string(),
    },
    handler: async (ctx, args): Promise<any> => {
        const user = await ctx.runQuery(api.users.getUserInfo, {});

        if (!args.projectId) {
            throw new Error("Project ID is required");
        }

        const response = await fetchWithAuth(ctx, `https://api.supabase.com/v1/projects/${args.projectId}/api-keys`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Supabase API error:', errorText);
            return errorText;
        }

        const apiKeys = await response.json();

        const anonKey = apiKeys[0].api_key;

        return { anonKey };
    },
});

async function checkProjectStatus(ctx: ActionCtx, projectId: string): Promise<{ status: string; isReady: boolean }> {
    const response = await fetchWithAuth(ctx, `https://api.supabase.com/v1/projects/${projectId}`, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
        },
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error('Failed to get project status:', errorText);
        return { status: 'unknown', isReady: false };
    }

    const project = await response.json();
    const status = project.status?.toLowerCase() || 'unknown';

    // Project is ready only when status is "active_healthy"
    const isReady = status === 'active_healthy';

    return { status, isReady };
}

async function waitForProjectReady(ctx: ActionCtx, projectId: string): Promise<{ success: boolean; error?: string }> {
    const maxWaitTime = 9 * 60 * 1000; // 9 minutes in milliseconds
    const retryInterval = 10 * 1000; // 10 seconds in milliseconds
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitTime) {
        const { status, isReady } = await checkProjectStatus(ctx, projectId);

        // console.log(`Project status: ${status}, isReady: ${isReady}`);

        if (isReady) {
            return { success: true };
        }

        // Check if we still have time for another retry
        const elapsedTime = Date.now() - startTime;
        if (elapsedTime + retryInterval < maxWaitTime) {
            // console.log(`Project not ready (status: ${status}), waiting 10 seconds before retry...`);
            await new Promise(resolve => setTimeout(resolve, retryInterval));
        } else {
            return {
                success: false,
                error: `Project did not become ready within 9 minutes. Last status: ${status}`
            };
        }
    }

    return {
        success: false,
        error: 'Timeout: Project did not become ready within 9 minutes'
    };
}

export const executeSQLQuery = action({
    args: {
        query: v.string(),
        projectId: v.string(),
    },
    handler: async (ctx, args): Promise<any> => {
        const user = await ctx.runQuery(api.users.getUserInfo, {});

        if (!args.projectId) {
            throw new Error("Project ID is required");
        }

        const response = await fetchWithAuth(ctx, `https://api.supabase.com/v1/projects/${args.projectId}/database/query`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ query: args.query }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Supabase API error:', errorText);
            return {
                success: false,
                error: errorText,
                message: `Error ${response.status}: ${errorText}`
            };
        }

        const data = await response.json();

        return {
            success: true,
            data: data,
            message: 'Consulta SQL ejecutada exitosamente'
        };
    },
});

export const deployEdgeFunction = action({
    args: {
        functionName: v.string(),
        fileContent: v.string(),
        projectId: v.string(),
    },
    handler: async (ctx, args): Promise<any> => {
        const user = await ctx.runQuery(api.users.getUserInfo, {});

        if (!user) {
            throw new Error("User not found");
        }

        if (!args.projectId) {
            throw new Error("Project ID is required");
        }

        if (!args.functionName) {
            throw new Error("Function name is required");
        }

        if (!args.fileContent) {
            throw new Error("File content is required");
        }

        const METADATA = {
            name: args.functionName,
            entrypoint_path: 'index.ts',
            verify_jwt: false,
            static_patterns: [],
        };

        // Build multipart/form-data body
        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(METADATA)], { type: 'application/json' }));
        // Provide the function source as a file - Supabase expects the file path to match entrypoint_path
        form.append('file', new Blob([args.fileContent], { type: 'application/typescript' }), 'index.ts');

        // Deploy to Supabase (slug as query param)
        const url = `https://api.supabase.com/v1/projects/${args.projectId}/functions/deploy?slug=${encodeURIComponent(args.functionName)}`;

        const response = await fetchWithAuth(ctx, url, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
            },
            body: form,
        });

        if (!response.ok) {
            const errorText = await response.text();
            return {
                success: false,
                error: errorText,
                status: response.status,
                message: `Error ${response.status}: ${errorText}`,
            };
        }

        const data = await response.json();
        return {
            success: true,
            data,
            message: 'Función desplegada exitosamente',
        };
    },
});

export const saveRedirectUrl = action({
    args: {
        redirectUrl: v.string(),
        projectId: v.string(),
    },
    handler: async (ctx, args): Promise<any> => {
        const user = await ctx.runQuery(api.users.getUserInfo, {});

        if (!user) {
            throw new Error("User not found");
        }

        if (!args.projectId) {
            throw new Error("Project ID is required");
        }

        if (!args.redirectUrl) {
            throw new Error("Redirect URL is required");
        }

        // Save redirect URL in Supabase auth config
        const response = await fetchWithAuth(ctx, `https://api.supabase.com/v1/projects/${args.projectId}/config/auth`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                uri_allow_list: args.redirectUrl,
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Supabase secrets API error:', errorText);
            return {
                success: false,
                error: errorText,
            };
        }

        return { success: true };
    },
})

export const saveResendKeyInSecrets = action({
    args: {
        projectId: v.string(),
    },
    handler: async (ctx, args): Promise<any> => {
        const user = await ctx.runQuery(api.users.getUserInfo, {});

        if (!user) {
            throw new Error("User not found");
        }

        if (!args.projectId) {
            throw new Error("Project ID is required");
        }

        const resendKey = process.env.RESEND_API_KEY;

        // Save Stripe credentials as secrets in Supabase
        const response = await fetchWithAuth(ctx, `https://api.supabase.com/v1/projects/${args.projectId}/secrets`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify([
                {
                    name: 'RESEND_API_KEY',
                    value: resendKey
                },
            ])
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Supabase secrets API error:', errorText);
            return {
                success: false,
                error: errorText,
            };
        }

        return { success: true };
    },
});

export const cleanupExpiredProjects = internalAction({
    args: {},
    handler: async (ctx): Promise<void> => {
        console.log('Cleaning up expired projects...');
        const chatsToDelete = await ctx.runMutation(internal.platformSupabase.getExpiredChats, {});

        for (const chat of chatsToDelete) {
            const user = await ctx.runQuery(internal.users.getById, { userId: chat.userId });

            if (!user) {
                continue;
            }

            if (user.plan === "free" && user.role !== "admin") {
                await ctx.runAction(internal.platformSupabase.deleteProjectInternal, {
                    projectId: chat.supabaseProjectId!,
                });

                await ctx.runMutation(internal.chats.deleteChatInternal, {
                    chatId: chat._id,
                });
            } else {
                await ctx.runMutation(internal.chats.updateSupabaseProjectDeletionDateInternal, {
                    chatId: chat._id,
                    supabaseProjectDeletionDate: undefined,
                });
            }
        }

        console.log('Expired projects cleaned up');
    },
});

export const getExpiredChats = internalMutation({
    args: {},
    handler: async (ctx) => {
        const now = Date.now();
        const allChats = await ctx.db.query("chats").collect();

        return allChats.filter(chat =>
            chat.supabaseProjectDeletionDate &&
            chat.supabaseProjectDeletionDate <= now &&
            chat.supabaseProjectId
        );
    },
});

export const saveStripeCredentials = action({
    args: {
        publishableKey: v.string(),
        secretKey: v.string(),
        webhookSecret: v.string(),
        projectId: v.string(),
    },
    handler: async (ctx, args): Promise<any> => {
        const user = await ctx.runQuery(api.users.getUserInfo, {});

        if (!user) {
            throw new Error("User not found");
        }

        if (!args.projectId) {
            throw new Error("Project ID is required");
        }

        // Save Stripe credentials as secrets in Supabase
        const response = await fetchWithAuth(ctx, `https://api.supabase.com/v1/projects/${args.projectId}/secrets`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify([
                {
                    name: 'STRIPE_PUBLISHABLE_KEY',
                    value: args.publishableKey
                },
                {
                    name: 'STRIPE_SECRET_KEY',
                    value: args.secretKey
                },
                {
                    name: 'STRIPE_WEBHOOK_SECRET',
                    value: args.webhookSecret
                }
            ])
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Supabase secrets API error:', errorText);
            return {
                success: false,
                error: errorText,
            };
        }

        return { success: true };
    },
});