const STYLE_PROMPTS = {
  story: {
    name: 'Little Story',
    prompt: 'Create a refined editorial photo-collage artwork with a warm ivory paper background. Preserve the real person and the original photographic identity. Extract the most recognizable subject as a realistic photographic cut-out, keeping the original face, hair, clothing, body proportions, pose, colors, and material texture. Add only a few tiny minimalist black hand-drawn line-art people interacting meaningfully with the subject: climbing, observing, carrying, repairing, or exploring. Add one short witty handwritten English phrase that feels like a quiet visual aside. Delicate, playful, tasteful, lots of negative space, art-book quality.'
  },
  doodle: {
    name: 'Daily Doodles',
    prompt: 'Turn the uploaded everyday photo into a playful visual diary. Keep the main photographic subject authentic and recognizable. Use a soft warm cream paper tone, subtle cut-paper collage layering, a few tiny black ink doodle characters interacting with real objects in the photo, and a short handwritten English aside. Whimsical but restrained, intimate, spontaneous, editorial, not childish clip-art.'
  },
  editorial: {
    name: 'Soft Editorial',
    prompt: 'Create a sophisticated art-magazine collage from the uploaded photo. Preserve the real subject faithfully, with no beauty retouching or body reshaping. Use warm off-white paper, generous negative space, refined asymmetrical composition, a realistic photographic cut-out, delicate black hand-drawn annotations and a tiny human figure or two that interact with the subject. Add one discreet handwritten English line. Quiet luxury editorial design, tactile paper, understated humor.'
  },
  dream: {
    name: 'Dream Notes',
    prompt: 'Transform the uploaded photo into a gentle surreal scrapbook scene while keeping the person photorealistic and recognizable. Preserve facial features, hairstyle, body shape, clothing and pose. Use a warm ivory background, realistic photo cut-outs, subtle paper shadows, tiny black line-art characters exploring the scene, and a small handwritten English phrase. A little surreal, poetic, playful, clean composition, not overdecorated.'
  }
};

const SHARED_WORKER_URL = 'https://little-story-lab-api.ranjiajia74.workers.dev';

const els = {
  imageInput: document.getElementById('imageInput'),
  dropzone: document.getElementById('dropzone'),
  fileMeta: document.getElementById('fileMeta'),
  styleList: document.getElementById('styleList'),
  customPrompt: document.getElementById('customPrompt'),
  preserveFace: document.getElementById('preserveFace'),
  modelSelect: document.getElementById('modelSelect'),
  qualitySelect: document.getElementById('qualitySelect'),
  layoutSelect: document.getElementById('layoutSelect'),
  connectionMode: document.getElementById('connectionMode'),
  connectionModeHint: document.getElementById('connectionModeHint'),
  workerUrl: document.getElementById('workerUrl'),
  saveWorkerBtn: document.getElementById('saveWorkerBtn'),
  openaiApiKey: document.getElementById('openaiApiKey'),
  toggleApiKeyBtn: document.getElementById('toggleApiKeyBtn'),
  clearApiKeyBtn: document.getElementById('clearApiKeyBtn'),
  apiStatus: document.getElementById('apiStatus'),
  generateBtn: document.getElementById('generateBtn'),
  downloadBtn: document.getElementById('downloadBtn'),
  resetBtn: document.getElementById('resetBtn'),
  emptyArt: document.getElementById('emptyArt'),
  loadingState: document.getElementById('loadingState'),
  resultImage: document.getElementById('resultImage'),
  resultCaption: document.getElementById('resultCaption'),
  notice: document.getElementById('notice')
};

const state = { file: null, style: 'story', resultUrl: null, busy: false };

function setNotice(message, type = 'normal') {
  els.notice.textContent = message;
  els.notice.dataset.type = type;
}

function setBusy(busy) {
  state.busy = busy;
  els.generateBtn.disabled = busy || !state.file;
  els.generateBtn.innerHTML = busy ? '<span>✳</span> Creating…' : '<span>✳</span> Generate artwork';
  els.loadingState.hidden = !busy;
  if (busy) {
    els.emptyArt.hidden = true;
    els.resultImage.hidden = true;
    els.resultCaption.textContent = 'Image model is working';
  }
}

function setApiStatus(connected) {
  els.apiStatus.textContent = connected ? 'Relay connected · BYOK' : 'Relay not connected';
  document.querySelector('.status-dot').style.background = connected ? '#7d9270' : '#c1a27b';
}

function getMode() {
  return els.connectionMode.value === 'self' ? 'self' : 'shared';
}

function getWorkerUrl() {
  return (els.workerUrl.value || '').trim().replace(/\/+$/, '');
}

function applyConnectionMode() {
  if (getMode() === 'shared') {
    els.workerUrl.value = SHARED_WORKER_URL;
    els.workerUrl.readOnly = true;
    els.connectionModeHint.textContent = '共享网站：使用项目维护者部署的转发 Worker；图片生成费用由你自己的 OpenAI API Key 承担。';
    els.saveWorkerBtn.textContent = 'Check shared relay';
  } else {
    els.workerUrl.value = localStorage.getItem('little-story-self-worker-url') || '';
    els.workerUrl.readOnly = false;
    els.connectionModeHint.textContent = '独立部署：先按 Setup guide 部署你自己的 Cloudflare Worker，再把 URL 填在这里。';
    els.saveWorkerBtn.textContent = 'Save & check my Worker';
  }
  setApiStatus(false);
}

async function saveWorkerUrl() {
  const value = getWorkerUrl();
  if (!value) {
    setApiStatus(false);
    setNotice('Enter your own Worker URL first.', 'error');
    return;
  }
  try {
    const parsed = new URL(value);
    if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error('Worker URL must use HTTPS (HTTP is allowed only for local testing).');
    if (getMode() === 'self') localStorage.setItem('little-story-self-worker-url', value);
    setApiStatus(false);
    setNotice('Checking Worker connection…');
    const response = await fetch(`${value}/health`, { method: 'GET' });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.ok || payload.authMode !== 'BYOK') {
      throw new Error('Worker health check failed or the Worker is not running the BYOK version. Deploy the updated worker/cloudflare-worker.js first.');
    }
    setApiStatus(true);
    setNotice('Relay is reachable. Add your own API Key to generate artwork.', 'success');
  } catch (error) {
    setApiStatus(false);
    setNotice(error.message || 'Could not reach the Worker. Check the URL, deployment and CORS settings.', 'error');
  }
}

function buildPrompt() {
  const layout = {
    split: 'Composition: vertical 3:4 poster. The upper half keeps the original photo scene and photographic atmosphere. The lower half becomes an ivory-paper collage continuation of the same story. The transition should feel editorial and seamless, not like a before/after comparison.',
    full: 'Composition: one unified full-frame editorial collage on warm ivory paper. Do not create a before/after comparison or a split-screen. Blend the original photographic subject naturally into the collage world.',
    bottom: 'Composition: a standalone warm ivory-paper collage poster focused on the extracted photographic subject. Do not include a before/after comparison, split-screen, or original-photo panel. Keep the subject photorealistic and proportionally accurate.'
  }[els.layoutSelect.value];
  const identity = els.preserveFace.checked
    ? 'Identity preservation is critical: keep the person’s real facial features, face shape, eyes, nose, mouth, skin texture, hairstyle, hairline, body shape, height impression, clothing, and pose faithful to the input. Do not beautify, slim, enlarge eyes, change age, change body proportions, or invent a different person. Keep natural imperfections and realistic photographic texture.'
    : 'Keep the person recognizably consistent with the reference photo while allowing subtle artistic treatment.';
  const custom = els.customPrompt.value.trim();
  return [
    STYLE_PROMPTS[state.style].prompt,
    layout,
    identity,
    'Do not add a large headline, logos, watermarks, UI elements, fake borders, or random decorative stickers. Use only a few purposeful doodle figures, and make their actions physically relate to the photographed subject. Make all typography minimal and legible.',
    custom ? `User art direction: ${custom}` : ''
  ].filter(Boolean).join('\n\n');
}

function updatePreviewFile(file) {
  if (!file) return;
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    setNotice('Unsupported file type. Please use JPG, PNG or WEBP.', 'error');
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    setNotice('This starter limits uploads to 10 MB. Please resize the photo and try again.', 'error');
    return;
  }
  state.file = file;
  if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
  state.resultUrl = null;
  els.resultImage.hidden = true;
  els.emptyArt.hidden = false;
  els.downloadBtn.disabled = true;
  els.generateBtn.disabled = false;
  els.fileMeta.textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`;
  els.resultCaption.textContent = 'Photo ready';
  setNotice('Photo loaded. Choose a direction, then generate your artwork.');
}

async function generateArtwork() {
  if (!state.file) {
    setNotice('Upload a photo first.', 'error');
    return;
  }
  const workerUrl = getWorkerUrl();
  if (!workerUrl) {
    setNotice('Connect a Worker URL first. Choose Shared or Self-hosted mode.', 'error');
    return;
  }
  // Read the key at request time only. It is never written to browser storage.
  const apiKey = (els.openaiApiKey.value || '').trim();
  if (!apiKey) {
    setNotice('Enter your own OpenAI API Key. Little Story Lab does not provide shared API credits.', 'error');
    els.openaiApiKey.focus();
    return;
  }
  if (apiKey.length > 2048 || /\s/.test(apiKey)) {
    setNotice('The API Key format looks invalid. Paste the key without spaces.', 'error');
    els.openaiApiKey.focus();
    return;
  }

  const form = new FormData();
  form.append('image', state.file, state.file.name);
  form.append('prompt', buildPrompt());
  form.append('model', els.modelSelect.value);
  form.append('quality', els.qualitySelect.value);
  form.append('size', '1024x1536');

  setBusy(true);
  setNotice('Sending your photo through the selected relay using your own API Key. This may take a little while.');
  try {
    const response = await fetch(`${workerUrl}/api/edit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || payload.message || `Request failed (${response.status})`);
    if (!payload.image) throw new Error('The image service returned no image data. Check the Worker logs.');

    const mime = payload.mimeType || 'image/png';
    const binary = atob(payload.image);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: mime });
    if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
    state.resultUrl = URL.createObjectURL(blob);
    els.resultImage.src = state.resultUrl;
    els.resultImage.hidden = false;
    els.emptyArt.hidden = true;
    els.downloadBtn.disabled = false;
    els.resultCaption.textContent = 'Your artwork is ready';
    setNotice('Done! The request used your own API Key. Download the artwork when you are happy with it.', 'success');
  } catch (error) {
    console.error('Little Story Lab generation error:', error.message);
    setNotice(error.message || 'Something went wrong. Check your Worker and your API Key.', 'error');
    els.resultCaption.textContent = 'Generation failed';
    els.emptyArt.hidden = false;
  } finally {
    setBusy(false);
  }
}

function resetStudio() {
  state.file = null;
  if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
  state.resultUrl = null;
  els.imageInput.value = '';
  els.fileMeta.textContent = 'No photo selected yet';
  els.resultImage.removeAttribute('src');
  els.resultImage.hidden = true;
  els.emptyArt.hidden = false;
  els.downloadBtn.disabled = true;
  els.generateBtn.disabled = true;
  els.resultCaption.textContent = 'Ready when you are';
  setNotice('Studio reset. Upload a new photo to begin.');
}

els.imageInput.addEventListener('change', event => updatePreviewFile(event.target.files?.[0]));
els.dropzone.addEventListener('dragover', event => { event.preventDefault(); els.dropzone.classList.add('dragover'); });
els.dropzone.addEventListener('dragleave', () => els.dropzone.classList.remove('dragover'));
els.dropzone.addEventListener('drop', event => {
  event.preventDefault();
  els.dropzone.classList.remove('dragover');
  updatePreviewFile(event.dataTransfer.files?.[0]);
});
els.styleList.addEventListener('click', event => {
  const button = event.target.closest('[data-style]');
  if (!button) return;
  state.style = button.dataset.style;
  els.styleList.querySelectorAll('.style-option').forEach(option => option.classList.toggle('active', option === button));
});
els.connectionMode.addEventListener('change', applyConnectionMode);
els.saveWorkerBtn.addEventListener('click', saveWorkerUrl);
els.generateBtn.addEventListener('click', generateArtwork);
els.resetBtn.addEventListener('click', resetStudio);
els.toggleApiKeyBtn.addEventListener('click', () => {
  const showing = els.openaiApiKey.type === 'text';
  els.openaiApiKey.type = showing ? 'password' : 'text';
  els.toggleApiKeyBtn.textContent = showing ? 'Show' : 'Hide';
  els.toggleApiKeyBtn.setAttribute('aria-label', showing ? 'Show API key' : 'Hide API key');
});
els.clearApiKeyBtn.addEventListener('click', () => {
  els.openaiApiKey.value = '';
  setNotice('Your API Key has been cleared from this page.');
});

// Clear the input when the page is being hidden or unloaded.
window.addEventListener('pagehide', () => {
  els.openaiApiKey.value = '';
});
els.downloadBtn.addEventListener('click', async () => {
  if (!state.resultUrl) return;
  try {
    const image = new Image();
    image.src = state.resultUrl;
    await image.decode();
    const targetWidth = 1024;
    const targetHeight = 1365;
    const sourceHeight = image.naturalWidth * targetHeight / targetWidth;
    const cropY = Math.max(0, (image.naturalHeight - sourceHeight) / 2);
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, cropY, image.naturalWidth, sourceHeight, 0, 0, targetWidth, targetHeight);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not prepare the PNG download.');
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `little-story-${Date.now()}-3x4.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(downloadUrl);
  } catch (error) {
    setNotice(error.message || 'Could not export the image.', 'error');
  }
});

applyConnectionMode();
