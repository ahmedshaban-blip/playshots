# PlayShots

Google Play screenshot studio — Quvlox Studio identity. Upload your app screens, write a headline per shot,
pick a style, generate a background with an image model using your own API key, and export every Play size.

Live: https://ahmedshaban-blip.github.io/playshots/

## What it does

Two stages, on purpose:

1. **Background (AI or drawn).** The image model produces only the background and the 3D props — empty of any
   phone or text, at the target aspect. With no API key, the same layout is drawn locally (gradient + clay props),
   so the tool is usable before you add a key.
2. **Composition (code, not AI).** The phone frame, the screenshot clipped inside it with the right corner radius,
   the headline with one accent word, and the pill badge are all drawn on a canvas. Sharp text, real screenshot,
   editable forever.

## Sizes exported

| Asset | Size |
| --- | --- |
| Phone | 1080 × 1920 |
| Tablet 7" | 1200 × 1920 |
| Tablet 10" | 1600 × 2560 |
| Feature graphic | 1024 × 500 |

Play limits the app enforces: 2–8 screenshots, each side 320–3840 px, longest side ≤ 2.3× the shortest, PNG ≤ 8 MB.
Sources: [Play Console Help — preview assets](https://support.google.com/googleplay/android-developer/answer/9866151).

## Your API key

The key is entered in **Settings** and stored in `localStorage` on your machine. It is never written to this repo
and never sent to any server of ours.

- **Gemini** — called straight from the browser to `generativelanguage.googleapis.com` (CORS is allowed by Google).
- **OpenAI** — OpenAI's edge answers the CORS preflight but strips the CORS headers from the real response, so a
  direct browser call can fail. `worker/` holds a 40-line Cloudflare Worker that forwards the request; the key is
  passed per request and never stored. Set its URL in Settings → *Proxy URL*.

## OpenAI-compatible providers

Provider → *OpenAI-compatible*, then fill Base URL, model id and key. The base URL is everything up to `/v1`;
the app calls `<base>/images/generations`. **Test connection** lists models (`<base>/models`), which is free and
generates nothing, and tells you whether your model id is offered.

Checked against the live endpoints on 2026-12-26 with a throwaway key — a probe POST answers 401/400 when the
image route exists and 404 when it does not:

| Provider | Base URL | `/images/generations` | Browser call |
| --- | --- | --- | --- |
| OpenRouter | `https://openrouter.ai/api/v1` | exists | works directly |
| Together | `https://api.together.xyz/v1` | exists | works directly |
| DeepInfra | `https://api.deepinfra.com/v1/openai` | exists | works directly |
| xAI | `https://api.x.ai/v1` | exists | works directly |
| OpenAI | `https://api.openai.com/v1` | exists | blocked by CORS, needs the Worker |
| Groq | `https://api.groq.com/openai/v1` | **404 — no image generation** | n/a |

"OpenAI-compatible" usually means the chat API, so a provider can be compatible and still have no way to draw an
image. The table is the honest answer for the ones worth trying; anything else is discovered with Test connection
and then a real generation.

## AI headlines

The ✨ button next to a caption (and *Suggest missing headlines* above the list) sends the screenshot itself, the app
name from the Generate tab, and any text already typed to the text model in Settings. The answer drops into the same
editable field, so it is a suggestion, never a lock-in. The prompt asks for one concrete line about what the screen
shows and bans the usual store-copy filler.

## Architecture

```
src/
  domain/        pure rules — no React, no DOM
    model/       types, Play sizes, presets and defaults
    rules/       caption parsing, layout geometry, prompt building
  data/          outside world
    image/       Gemini and OpenAI clients, provider dispatch
    storage/     localStorage settings
  render/        canvas engine — no React
    canvas/      gradient, props, phone warp, text, compose
    export/      ZIP writer, downloads
  presentation/  React
    features/    canvas · shots · style · generate · settings
    layout/      top bar, foot bar
    services/    generate + export orchestration
    state/       studio store, shot factory, samples
    ui/          button, field, segmented, tabs
  i18n/          ar/en strings, RTL
```

Rules kept: one component per file, no file over 150 lines, pure domain separate from the UI, canvas engine free
of React.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # dist/
npm test           # node --test on the pure rules
```

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`: it installs, runs the tests, builds, and publishes `dist/`
to GitHub Pages. No secrets are needed.

To move it to Cloudflare Pages instead: Workers & Pages → Create → Pages → Connect to Git → pick this repo,
framework preset Vite, build command `npm run build`, output directory `dist`.

`worker/` is optional and only needed for OpenAI; deploy it with `npx wrangler deploy` inside `worker/`.

## Keyboard and pointer

- Drag the phone to move it, drag anywhere else to pan, wheel to zoom, double-click to fit.
- `Ctrl/Cmd + V` pastes a screenshot straight from the clipboard.
