import type { Plugin } from "@opencode-ai/plugin"

/**
 * Shape of the JSON body returned by the provider on HTTP 429.
 * `repeat_at` is a unix timestamp (seconds) of when the request may be retried.
 */
type RateLimitBody = {
  repeat_at?: number
}

type PluginConfig = {
  /**
   * Provider IDs to patch. Defaults to every provider already present in
   * `config.provider`. Pass this if your provider only exists via env vars /
   * models.dev and has no entry in opencode.json yet.
   */
  providers?: string[]
  /** How often to refresh the countdown toast, in ms. Default 1000. */
  tickMs?: number
}

const TICK_MS_DEFAULT = 1000

export const RateLimitWait: Plugin = async ({ client }, options) => {
  const config = (options ?? {}) as PluginConfig
  const tickMs = config.tickMs ?? TICK_MS_DEFAULT

  // Note: retrying replays `init` as-is, so this assumes request bodies are
  // reusable (e.g. a JSON string), not a one-shot ReadableStream.
  const wrap = (base: typeof fetch): typeof fetch => {
    return async (input, init) => {
      for (;;) {
        const response = await base(input, init)
        if (response.status !== 429) return response

        const repeatAt = await readRepeatAt(response)
        if (repeatAt === undefined) return response

        const aborted = await waitWithCountdown(client, repeatAt, tickMs, init?.signal ?? undefined)
        if (aborted) return response

        // repeat_at has passed: loop back around and retry the request.
      }
    }
  }

  return {
    config: async (cfg) => {
      cfg.provider ??= {}
      const ids = config.providers ?? Object.keys(cfg.provider)
      for (const id of ids) {
        cfg.provider[id] ??= {}
        const providerConfig = cfg.provider[id] as { options?: Record<string, any> }
        providerConfig.options ??= {}
        const existing = (providerConfig.options.fetch as typeof fetch | undefined) ?? fetch
        providerConfig.options.fetch = wrap(existing)
      }
    },
  }
}

async function readRepeatAt(response: Response): Promise<number | undefined> {
  try {
    const body = (await response.clone().json()) as RateLimitBody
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
    }).catch(() => {})

    await sleep(Math.min(tickMs, remainingMs), signal)
  }

  await client.tui
    .showToast({ body: { title: "Rate limited", message: "Retrying now…", variant: "info", duration: 2000 } })
    .catch(() => {})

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

export default RateLimitWait
