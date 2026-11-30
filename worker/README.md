# Little Story Lab — BYOK Worker

This Worker is a stateless relay for the OpenAI Images API. It does not use, store, or require the project owner's OpenAI API key. Every `/api/edit` request must include the current user's own key in the `Authorization: Bearer ...` header.

## Two supported modes

### 1. Shared website

The hosted website uses the project-maintained Worker URL:

```text
https://little-story-lab-api.ranjiajia74.workers.dev
```

Each visitor enters their own OpenAI API key in the page. The browser sends that key to the Worker for the current request; the Worker forwards it to OpenAI. The app code does not write keys to localStorage, sessionStorage, cookies, logs, or a database.

In shared mode, the project Worker receives the key transiently while forwarding the request. Users who do not want a third-party relay to receive their key should use self-hosted mode.

### 2. Self-hosted

Each user can fork or download the repository and deploy this Worker into their own Cloudflare account. They then enter their own Worker URL and their own OpenAI API key in the website.

## Deploy your own Worker

Requirements: Cloudflare account, Node.js, and Wrangler CLI.

```bash
npm install -g wrangler
wrangler login
cd worker
wrangler deploy
```

Wrangler prints a `workers.dev` URL. Paste that URL into Little Story Lab and click **Save & check my Worker**.

### Optional: restrict browser origins

For production, set a comma-separated allowlist of exact website origins as a plain Worker variable named `ALLOWED_ORIGINS`. Example:

```text
https://YOUR-USERNAME.github.io
```

If no allowlist is configured, the Worker uses `Access-Control-Allow-Origin: *`. CORS is a browser policy, not authentication. Configure Cloudflare rate limiting on a public shared relay to protect the relay host's request quota.

## API

### `GET /health`

Returns a non-sensitive status response with `authMode: BYOK` and `keyStorage: none`.

### `POST /api/edit`

Request: `multipart/form-data`

| Field | Required | Description |
|---|---:|---|
| `image` | Yes | JPG, PNG or WEBP image, max 10 MB |
| `prompt` | Yes | Image-edit prompt, max 32,000 characters |
| `model` | No | `gpt-image-2.6-sunburst` or `gpt-image-2.6-flare` |
| `quality` | No | `medium` or `high` |
| `size` | No | `1024x1536` |

Header:

```http
Authorization: Bearer YOUR_OWN_OPENAI_API_KEY
```

The Worker forwards the user's key to `https://api.openai.com/v1/images/edits`. It does not fall back to an owner key.

## Security and billing

- The API key is held in the browser page memory and sent with the generation request.
- The frontend does not persist the key. Refreshing the page clears it.
- The Worker code does not write the key to logs, storage, or a database.
- In shared mode, the shared Worker transiently receives the key. Self-host if you want the relay to run in your own Cloudflare account.
- OpenAI image-generation charges are billed to the API account belonging to the key supplied for that request.
- Shared mode still uses the project owner's Cloudflare Worker request/CPU quota. Self-hosting moves that Worker usage to the user's Cloudflare account.
- CORS is not authentication. Consider Cloudflare rate limiting for a public shared relay.
- Never commit API keys, `.env` files, or secret files.
