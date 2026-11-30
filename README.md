<div align="center">

# Little Story Lab
### AI Photo Collage Studio

**Turn ordinary photos into little illustrated worlds.**

*Real photographs · tiny hand-drawn people · warm paper · small stories*

</div>

---

## The idea

Little Story Lab turns everyday photographs into editorial-style photo collages. It keeps the real person and the real moment at the center, then adds a second layer of visual storytelling: photographic cut-outs, warm paper space, tiny line-art characters, and a handwritten aside.

The guiding principle is simple: **keep the person real; let the world around them become playful.**

## Features

- JPG, PNG and WEBP upload (up to 10 MB).
- Four art directions: Little Story, Daily Doodles, Soft Editorial and Dream Notes.
- Identity-aware prompts to preserve facial features, hairstyle, clothing, pose and body proportions.
- OpenAI Images editing through a Cloudflare Worker relay.
- GPT Image 2.6 Sunburst and Flare model selection.
- 3:4 portrait export, with split-story, full-frame and subject-focused compositions.
- PNG download.
- Static HTML/CSS/vanilla JavaScript frontend — no build step required.
- **BYOK (Bring Your Own Key): every user supplies their own OpenAI API key.**

## BYOK: two ways to use the app

Little Story Lab never provides a shared OpenAI API key or shared image-generation credits.

### Shared website

1. Open the hosted website.
2. Select **Shared website · project relay**.
3. Enter your own OpenAI API key.
4. Upload a photo and generate.

The shared Worker receives the key transiently for the request and forwards it to OpenAI. The current Worker code does not store or log the key. OpenAI usage is billed to the account associated with the key you supplied.

### Self-hosted

1. Fork or download this repository.
2. Deploy `worker/cloudflare-worker.js` into your own Cloudflare account.
3. Select **Self-hosted · my own Worker** in the website.
4. Enter your own Worker URL and your own OpenAI API key.

Your Worker request/CPU usage and OpenAI image-generation usage are then associated with your own accounts.

**Privacy note:** shared mode routes the user's key through the project-maintained Worker. If you do not want a third-party relay to receive your key, use self-hosted mode.

## Architecture

```text
                         Shared website mode
Browser (your own OpenAI API key)
        |
        | Authorization: Bearer <your key> + image + prompt
        v
Project-maintained Cloudflare Worker
        |
        | forwards the same user key; no owner-key fallback
        v
OpenAI Images API — POST /v1/images/edits
        |
        v
Browser preview + PNG download


                         Self-hosted mode
Browser (your own OpenAI API key)
        |
        v
Your own Cloudflare Worker
        |
        v
OpenAI Images API — billed to your own API account
```

The Worker does not read `env.OPENAI_API_KEY`. There is no project-owner API key in the generation path.

## Run the frontend locally

```bash
python -m http.server 8080
```

Open `http://localhost:8080`.

## Deploy the website to GitHub Pages

1. Create a GitHub repository (suggested name: `little-story-lab`).
2. Upload the repository contents with `index.html` in the repository root.
3. Open **Settings → Pages**.
4. Select **Deploy from a branch**, branch `main`, folder `/ (root)`.
5. Wait for GitHub Pages to publish the site.

## Deploy your own Worker

See [`worker/README.md`](worker/README.md).

Quick version:

```bash
npm install -g wrangler
wrangler login
cd worker
wrangler deploy
```

No `OPENAI_API_KEY` Worker secret is required. The browser sends each user's own key per generation request. If you are upgrading an existing single-owner Worker, deploy and verify the BYOK version before deleting the old unused `OPENAI_API_KEY` secret from Cloudflare.

Optionally configure a comma-separated plain-text Worker variable named `ALLOWED_ORIGINS` with your exact website origin(s). CORS restricts browser origins but is not authentication.

## Privacy & security

- API keys are entered in a password field and kept only in the current page's memory.
- The frontend does not write API keys to localStorage, sessionStorage, cookies, or project files.
- The Worker forwards the caller's key to OpenAI and does not store or log it.
- In shared mode, the project Worker transiently receives the user's key. Use self-hosted mode for full control over the relay.
- The app does not persist uploaded images or generated images in a server-side database.
- CORS is not authentication. Public relay operators should configure Cloudflare rate limiting to protect Worker request/CPU quota.
- Shared mode uses the project host's Cloudflare Worker quota, even though OpenAI generation charges belong to the user supplying the key.
- Never commit API keys or secret files.

## Current limitations

- No account system, cloud history, payment system, or public gallery.
- Image models may alter small identity details; review outputs before publishing.
- Handwritten text and tiny figures can vary between generations.
- The shared relay URL is configured in `app.js`; project maintainers should update it when moving the hosted Worker.

## Tech stack

- HTML, CSS, vanilla JavaScript
- Cloudflare Workers
- OpenAI Images API
- GitHub Pages

## License

MIT — see [`LICENSE`](LICENSE).

---

<div align="center">

**A little less perfect. A little more personal.**

</div>
