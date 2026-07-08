# opencode-plugin-rate-limit-wait

An [opencode](https://opencode.ai) plugin with a single dependency
(`@opencode-ai/plugin`, and even that's only used for types — it's erased at
build time, so the plugin has **zero runtime dependencies**).

When an OpenAI-compatible provider responds with `HTTP 429` and a JSON body
containing a `repeat_at` field (a unix timestamp in **seconds** telling you
when it's safe to retry), this plugin:

1. Waits until `repeat_at`.
2. Shows a countdown toast ("Retrying in 12s…") that updates roughly once a
   second and disappears on its own once the request is retried.
3. Automatically re-sends the exact same request.

If the 429 response doesn't have a `repeat_at` field, or the field isn't a
number, the response is passed through untouched (no wait, no retry) so
normal error handling still applies.

## Attention: the plugin is vibecoded to 'just work' for its sole purpose and not intended to be changed unless it fails to 'just work'.

## How it works

opencode lets a plugin's `config` hook set a custom `fetch` implementation
per provider (`provider.<id>.options.fetch`). This plugin wraps whatever
`fetch` a provider already has (default: the global `fetch`) with a loop that
intercepts 429s, waits, and retries — everything else passes straight
through.

## Install

Add it to `opencode.json`/`opencode.jsonc`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugin": ["opencode-plugin-rate-limit-wait"]
}
```

Also, specifying any of the next strings in "plugins" array should work:
```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugin": [
    "pettro98/opencode-plugin-rate-limit-wait",
    "github:pettro98/opencode-plugin-rate-limit-wait",
    "git://github.com/pettro98/opencode-plugin-rate-limit-wait",
    "git://github.com/pettro98/opencode-plugin-rate-limit-wait.git",
    "git+ssh://github.com:pettro98/opencode-plugin-rate-limit-wait",
    "git+ssh://github.com:pettro98/opencode-plugin-rate-limit-wait.git",
    "https://github.com/pettro98/opencode-plugin-rate-limit-wait",
    "https://github.com/pettro98/opencode-plugin-rate-limit-wait.git",
    // ... or any other ways that `npm install` accepts as a package specification
  ]
}
```

Or, without publishing to npm, drop `index.ts` into `.opencode/plugin/` in
your project (or `~/.config/opencode/plugin/` globally) — opencode runs it
via Bun with no build step required.

By default the plugin patches every provider already listed under
`config.provider` in your opencode config. If your OpenAI-compatible
provider only exists via an env var / models.dev (i.e. it has no explicit
entry under `provider` in your config), tell the plugin about it explicitly:

```jsonc
{
  "plugin": [["opencode-plugin-rate-limit-wait", { "providers": ["my-provider-id"] }]]
}
```

## Options

| Option      | Type       | Default                          | Description                                              |
| ----------- | ---------- | --------------------------------- | ---------------------------------------------------------- |
| `providers` | `string[]` | every id in `config.provider`     | Provider IDs to patch.                                     |
| `tickMs`    | `number`   | `1000`                            | How often the countdown toast refreshes, in milliseconds.  |

## Expected 429 response shape

```json
{
  "repeat_at": 1751980800
}
```

`repeat_at` is a unix timestamp in **seconds** (not milliseconds).

## Development

```sh
npm install
npm run typecheck
```
