import type { Plugin, PluginOptions } from "@opencode-ai/plugin"

import * as EventHooks from "./src/events"
import { Logger } from "./src/logging"
new Logger().info("Plugin is loading...")


type RateLimitPluginConfig = {
    [provider: string]: {
        tick_ms: number
        time_type: 'absolute' | 'relative'
        time_property: string
    }
}

const DEFAULT: RateLimitPluginConfig = {
    "@": {
        tick_ms: 1000,
        time_type: 'absolute',
        time_property: 'reset_time'
    }
}

export const RateLimitPlugin: Plugin = async ({ client, directory, worktree, serverUrl }, options?: PluginOptions) => {
    const logger = new Logger("INITI")
    logger.info(`Initializing pluigin: Directory=${directory}, Worktree=${worktree}, Server=${serverUrl}`)
    const pluginCfg = { ...DEFAULT, ...(options as RateLimitPluginConfig) ?? {} }

    const disposeLogger = new Logger("FINIT")

    return {
        dispose: async () => {
            disposeLogger.info("Shutting down plugin...")
        },
        event: async (input) => {
            switch (input.event.type) {
                case "session.status": {
                    return EventHooks.session_status(input.event)
                }
                case "session.error": {
                    return EventHooks.session_error(input.event)
                }
                case "message.part.updated":
                case "message.updated":
                case "session.updated":
                default:
                    logger.debug(`### EVENT ${input.event.type} : ${JSON.stringify(input.event, null, 0)} ###`)
            }
        },
        "chat.message": async (input, output) => {
            logger.debug(`### HOOK "chat.message" : input=${JSON.stringify(input, null, 0)} output=${JSON.stringify(output, null, 0)} ###`)
        },
        "chat.headers": async (input, output) => {
            logger.debug(`### HOOK "chat.headers" : input=${JSON.stringify(input, null, 0)} output=${JSON.stringify(output, null, 0)} ###`)
        },
        "chat.params": async (input, output) => {
            logger.debug(`### HOOK "chat.params" : input=${JSON.stringify(input, null, 0)} output=${JSON.stringify(output, null, 0)} ###`)
        },
        "experimental.chat.system.transform": async (input, output) => {
            logger.debug(`### HOOK "experimental.chat.system.transform" : input=${JSON.stringify(input, null, 0)} output=${JSON.stringify(output, null, 0)} ###`)
        },
        "experimental.chat.messages.transform": async (input, output) => {
            logger.debug(`### HOOK "experimental.chat.messages.transform" : input=${JSON.stringify(input, null, 0)} output=${JSON.stringify(output, null, 0)} ###`)
        }
    }
}


async function readRepeatAt(response: Response): Promise<number | undefined> {
    try {
        const body = await response.clone().json()
        const repeatAt = body?.repeat_at
        return typeof repeatAt === "number" && Number.isFinite(repeatAt) ? repeatAt : undefined
    } catch {
        return undefined
    }
}

/**
 * Shows a countdown toast until `repeatAtSeconds`, refreshing every `tickMs`.
 * Returns true if the wait was aborted early (e.g. the user cancelled the request).
 */
async function waitWithCountdown(
    client: { tui: { showToast: (args: { body: { title?: string; message: string; variant: "info" | "success" | "warning" | "error"; duration?: number } }) => Promise<unknown> } },
    repeatAtSeconds: number,
    tickMs: number,
    signal: AbortSignal | undefined,
): Promise<boolean> {
    const targetMs = repeatAtSeconds * 1000

    while (true) {
        if (signal?.aborted) return true

        const remainingMs = targetMs - Date.now()
        if (remainingMs <= 0) break

        await client.tui.showToast({
            body: {
                title: "Rate limited",
                message: `Retrying in ${formatCountdown(remainingMs)}…`,
                variant: "warning",
                duration: Math.min(tickMs, remainingMs) + 250,
            },
        }).catch(() => { })

        await sleep(Math.min(tickMs, remainingMs), signal)
    }

    await client.tui
        .showToast({ body: { title: "Rate limited", message: "Retrying now…", variant: "info", duration: 2000 } })
        .catch(() => { })

    return false
}

function formatCountdown(ms: number): string {
    const totalSeconds = Math.ceil(ms / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        const timer = setTimeout(resolve, ms)
        signal?.addEventListener(
            "abort",
            () => {
                clearTimeout(timer)
                resolve()
            },
            { once: true },
        )
    })
}

export default RateLimitPlugin
