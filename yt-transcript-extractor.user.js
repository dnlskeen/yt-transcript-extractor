// ==UserScript==
// @name        YouTube Transcript Extractor
// @description Instant YouTube subtitle extraction for Safari (and other browsers)
// @match       *://www.youtube.com/watch*
// @match       *://m.youtube.com/watch*
// @version     3.1.0
// @author      dnlskeen
// @license     MIT
// @homepageURL https://github.com/dnlskeen/yt-transcript-extractor
// @supportURL  https://github.com/dnlskeen/yt-transcript-extractor/issues
// @run-at      document-idle
// ==/UserScript==

(function () {
  'use strict';

  const script = document.createElement('script');
  script.textContent = `
(function() {
  'use strict';

  const BUTTON_ID = 'yt-transcript-btn';
  const MODAL_ID = 'yt-transcript-modal';
  const STYLE_ID = 'yt-transcript-styles';
  let cancelFn = null;

  // ── Styles ──────────────────────────────────────────────

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = \`
      @keyframes yt-tr-spin {
        to { transform: rotate(360deg); }
      }
      #\${BUTTON_ID} {
        position: fixed; bottom: 20px; right: 20px; z-index: 99999;
        padding: 10px 16px; font-size: 14px; font-weight: 600;
        color: #fff; background: #c00; border: none; border-radius: 8px;
        cursor: pointer; box-shadow: 0 2px 10px rgba(0,0,0,0.35);
        transition: all 0.2s; display: flex; align-items: center; gap: 8px;
        font-family: system-ui, -apple-system, sans-serif;
      }
      #\${BUTTON_ID}:hover { opacity: 0.88; }
      #\${BUTTON_ID}:disabled { cursor: default; opacity: 1; }
      #\${BUTTON_ID} .yt-tr-spinner {
        width: 16px; height: 16px; border: 2.5px solid rgba(255,255,255,0.3);
        border-top-color: #fff; border-radius: 50%;
        animation: yt-tr-spin 0.7s linear infinite; flex-shrink: 0;
      }
      #\${MODAL_ID} {
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0,0,0,0.7); z-index: 100000;
        display: flex; align-items: center; justify-content: center;
        backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
        font-family: system-ui, -apple-system, sans-serif;
      }
      #\${MODAL_ID} .yt-tr-box {
        background: #1a1a1a; color: #eee; border-radius: 14px;
        padding: 20px; width: 640px; max-width: 92vw; max-height: 82vh;
        display: flex; flex-direction: column; gap: 14px;
        box-shadow: 0 12px 40px rgba(0,0,0,0.6);
        border: 1px solid rgba(255,255,255,0.08);
      }
      #\${MODAL_ID} .yt-tr-header {
        display: flex; justify-content: space-between; align-items: center;
        gap: 12px; flex-wrap: wrap;
      }
      #\${MODAL_ID} .yt-tr-title {
        font-weight: 600; font-size: 15px; color: #ccc;
        flex: 1; min-width: 200px;
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      #\${MODAL_ID} .yt-tr-controls { display: flex; gap: 6px; align-items: center; }
      #\${MODAL_ID} .yt-tr-lang {
        padding: 5px 8px; font-size: 12px; background: #2a2a2a; color: #ccc;
        border: 1px solid #444; border-radius: 6px; cursor: pointer;
        font-family: system-ui, -apple-system, sans-serif;
      }
      #\${MODAL_ID} .yt-tr-btn {
        padding: 6px 12px; font-size: 13px; font-weight: 600;
        color: #fff; border: none; border-radius: 6px;
        cursor: pointer; transition: all 0.15s;
      }
      #\${MODAL_ID} .yt-tr-btn:hover { opacity: 0.85; }
      #\${MODAL_ID} .yt-tr-copy { background: #c00; }
      #\${MODAL_ID} .yt-tr-download { background: #2563eb; }
      #\${MODAL_ID} .yt-tr-close {
        padding: 6px 10px; font-size: 17px; font-weight: 700;
        color: #666; background: transparent; border: none;
        border-radius: 6px; cursor: pointer; transition: color 0.15s;
      }
      #\${MODAL_ID} .yt-tr-close:hover { color: #fff; }
      #\${MODAL_ID} textarea {
        flex: 1; min-height: 320px; padding: 14px;
        background: #0d0d0d; color: #ddd; border: 1px solid #2a2a2a;
        border-radius: 10px; font-size: 13px; line-height: 1.6;
        resize: vertical; font-family: system-ui, -apple-system, sans-serif;
        outline: none; transition: border-color 0.15s;
      }
      #\${MODAL_ID} textarea:focus { border-color: #555; }
      #\${MODAL_ID} .yt-tr-footer {
        display: flex; justify-content: space-between;
        font-size: 12px; color: #555;
      }
    \`;
    document.head.appendChild(style);
  }

  // ── Floating Button ─────────────────────────────────────

  function createButton() {
    if (document.getElementById(BUTTON_ID)) return;
    injectStyles();
    const btn = document.createElement('button');
    btn.id = BUTTON_ID;
    btn.innerHTML = '📋 <span>Copy Transcript</span>';
    btn.addEventListener('click', onButtonClick);
    document.body.appendChild(btn);
  }

  function setBtnState(state, text) {
    const btn = document.getElementById(BUTTON_ID);
    if (!btn) return;
    if (state === 'loading') {
      btn.innerHTML = '<div class="yt-tr-spinner"></div><span>' + text + '</span>';
      btn.disabled = true;
      btn.style.background = '#333';
    } else if (state === 'cancel') {
      btn.innerHTML = '✕ <span>Cancel</span>';
      btn.disabled = false;
      btn.style.background = '#b35900';
    } else if (state === 'result') {
      btn.innerHTML = '<span>' + text + '</span>';
      btn.disabled = false;
      setTimeout(() => {
        btn.innerHTML = '📋 <span>Copy Transcript</span>';
        btn.style.background = '#c00';
      }, 3000);
    } else {
      btn.innerHTML = '📋 <span>Copy Transcript</span>';
      btn.disabled = false;
      btn.style.background = '#c00';
    }
  }

  // ── Main Logic ──────────────────────────────────────────

  async function onButtonClick() {
    if (cancelFn) {
      cancelFn();
      cancelFn = null;
      setBtnState('default');
      return;
    }

    setBtnState('loading', 'Loading...');

    try {
      const result = await extractViaIntercept();
      if (!result || !result.text) {
        setBtnState('result', '❌ No subtitles found');
        return;
      }
      showModal(result.text, result.tracks, result.currentLang);
      setBtnState('result', '✅ Done! (' + result.text.length + ' chars)');
    } catch (err) {
      if (err.message === 'cancelled') {
        setBtnState('default');
        return;
      }
      console.error('[YT Transcript]', err);
      setBtnState('result', '❌ ' + err.message);
    }
  }

  function extractViaIntercept() {
    return new Promise((resolve, reject) => {
      const originalOpen = XMLHttpRequest.prototype.open;
      const originalSend = XMLHttpRequest.prototype.send;
      let done = false;

      function cleanup() {
        XMLHttpRequest.prototype.open = originalOpen;
        XMLHttpRequest.prototype.send = originalSend;
        cancelFn = null;
      }

      function finish(resolver, value) {
        if (done) return;
        done = true;
        cleanup();
        resolver(value);
      }

      cancelFn = () => finish(reject, new Error('cancelled'));

      XMLHttpRequest.prototype.open = function(method, url) {
        this._ytUrl = url;
        return originalOpen.apply(this, arguments);
      };

      XMLHttpRequest.prototype.send = function() {
        if (this._ytUrl && this._ytUrl.includes('timedtext')) {
          this.addEventListener('load', function() {
            try {
              const text = parseSubtitleResponse(this.responseText);
              const lang = extractLangFromUrl(this._ytUrl);
              const tracks = getAvailableTracks();
              finish(resolve, { text, tracks, currentLang: lang });
            } catch (e) {
              finish(reject, e);
            }
          });
          this.addEventListener('error', function() {
            finish(reject, new Error('Failed to load subtitles'));
          });
        }
        return originalSend.apply(this, arguments);
      };

      setBtnState('cancel');

      const player = document.querySelector('#movie_player');
      if (!player) { finish(reject, new Error('Player not found')); return; }

      player.setOption('captions', 'reload', true);

      setTimeout(() => {
        finish(reject, new Error('Timeout: subtitles did not load (10s)'));
      }, 10000);
    });
  }

  function extractLangFromUrl(url) {
    try {
      const u = new URL(url, location.origin);
      return u.searchParams.get('lang') || 'unknown';
    } catch { return 'unknown'; }
  }

  function getAvailableTracks() {
    try {
      const player = document.querySelector('#movie_player');
      const resp = player?.getPlayerResponse?.();
      return resp?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
    } catch { return []; }
  }

  function parseSubtitleResponse(raw) {
    if (!raw || raw.length === 0) return null;
    const data = JSON.parse(raw);
    if (!data?.events) return null;

    const lines = [];
    for (const event of data.events) {
      if (!event.segs) continue;
      const line = event.segs
        .map(s => (s.utf8 || '').replace(/\\n/g, ' '))
        .join('')
        .trim();
      if (line) lines.push(line);
    }

    const deduped = lines.filter((line, i) => i === 0 || line !== lines[i - 1]);
    return deduped.length > 0 ? deduped.join('\\n') : null;
  }

  // ── Reload with Different Language ──────────────────────

  function reloadWithLang(langCode, kind) {
    return new Promise((resolve, reject) => {
      const originalOpen = XMLHttpRequest.prototype.open;
      const originalSend = XMLHttpRequest.prototype.send;
      let done = false;

      function cleanup() {
        XMLHttpRequest.prototype.open = originalOpen;
        XMLHttpRequest.prototype.send = originalSend;
      }

      function finish(resolver, value) {
        if (done) return;
        done = true;
        cleanup();
        resolver(value);
      }

      XMLHttpRequest.prototype.open = function(method, url) {
        this._ytUrl = url;
        return originalOpen.apply(this, arguments);
      };

      XMLHttpRequest.prototype.send = function() {
        if (this._ytUrl && this._ytUrl.includes('timedtext')) {
          this.addEventListener('load', function() {
            try {
              finish(resolve, parseSubtitleResponse(this.responseText));
            } catch (e) { finish(reject, e); }
          });
          this.addEventListener('error', function() { finish(reject, new Error('Load failed')); });
        }
        return originalSend.apply(this, arguments);
      };

      const player = document.querySelector('#movie_player');
      const tracks = player?.getOption?.('captions', 'tracklist') || [];
      const track = tracks.find(t => t.languageCode === langCode) || { languageCode: langCode };
      player.setOption('captions', 'track', track);

      setTimeout(() => finish(reject, new Error('Timeout')), 10000);
    });
  }

  // ── Modal ───────────────────────────────────────────────

  function showModal(text, tracks, currentLang) {
    let modal = document.getElementById(MODAL_ID);
    if (modal) modal.remove();
    injectStyles();

    const player = document.querySelector('#movie_player');
    const videoData = player?.getVideoData?.() || {};
    const title = videoData.title || 'Video';
    const lineCount = text.split('\\n').length;

    modal = document.createElement('div');
    modal.id = MODAL_ID;

    // Language options
    let langOptions = '';
    if (tracks && tracks.length > 0) {
      langOptions = tracks.map(t => {
        const sel = t.languageCode === currentLang ? 'selected' : '';
        const label = t.name?.simpleText || t.languageName || t.languageCode;
        return '<option value="' + escHtml(t.languageCode) + ':' + escHtml(t.kind || '') + '" ' + sel + '>' + escHtml(label) + '</option>';
      }).join('');
    }

    modal.innerHTML = \`
      <div class="yt-tr-box">
        <div class="yt-tr-header">
          <span class="yt-tr-title">\${escHtml(title)}</span>
          <div class="yt-tr-controls">
            \${langOptions ? '<select class="yt-tr-lang" id="yt-tr-lang">' + langOptions + '</select>' : ''}
            <button class="yt-tr-btn yt-tr-copy" id="yt-tr-copy-btn">📋 Copy</button>
            <button class="yt-tr-btn yt-tr-download" id="yt-tr-dl-btn">💾 TXT</button>
            <button class="yt-tr-close" id="yt-tr-close-btn">✕</button>
          </div>
        </div>
        <textarea id="yt-tr-textarea" readonly>\${escHtml(text)}</textarea>
        <div class="yt-tr-footer">
          <span id="yt-tr-stats">\${lineCount} lines · \${text.length} chars</span>
          <span>YT Transcript Extractor</span>
        </div>
      </div>
    \`;

    document.body.appendChild(modal);

    // ── Copy button
    document.getElementById('yt-tr-copy-btn').addEventListener('click', () => {
      const ta = document.getElementById('yt-tr-textarea');
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      document.execCommand('copy');
      const btn = document.getElementById('yt-tr-copy-btn');
      btn.textContent = '✅ Copied!';
      setTimeout(() => { btn.textContent = '📋 Copy'; }, 2000);
    });

    // ── Download button
    document.getElementById('yt-tr-dl-btn').addEventListener('click', () => {
      const ta = document.getElementById('yt-tr-textarea');
      const blob = new Blob([ta.value], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      const safeTitle = title.replace(/[^a-zA-Z0-9а-яА-ЯёЁ\\s-]/g, '').trim().slice(0, 80);
      a.download = (safeTitle || 'transcript') + '.txt';
      a.click();
      URL.revokeObjectURL(a.href);
    });

    // ── Language switch
    const langSelect = document.getElementById('yt-tr-lang');
    if (langSelect) {
      langSelect.addEventListener('change', async () => {
        const [lang, kind] = langSelect.value.split(':');
        const ta = document.getElementById('yt-tr-textarea');
        const stats = document.getElementById('yt-tr-stats');
        ta.value = 'Loading...';
        try {
          const newText = await reloadWithLang(lang, kind);
          if (newText) {
            ta.value = newText;
            const lc = newText.split('\\n').length;
            stats.textContent = lc + ' lines · ' + newText.length + ' chars';
          } else {
            ta.value = 'No subtitles available for this language.';
            stats.textContent = '0 lines · 0 chars';
          }
        } catch (e) {
          ta.value = 'Error: ' + e.message;
        }
      });
    }

    // ── Close handlers
    document.getElementById('yt-tr-close-btn').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    document.addEventListener('keydown', function esc(e) {
      if (e.key === 'Escape') { modal.remove(); document.removeEventListener('keydown', esc); }
    });
  }

  function escHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ── Init ────────────────────────────────────────────────

  function init() {
    if (window.location.pathname === '/watch') {
      setTimeout(createButton, 1500);
    } else {
      const el = document.getElementById(BUTTON_ID);
      if (el) el.remove();
    }
  }

  init();

  // YouTube SPA navigation
  const obs = new MutationObserver(() => {
    if (window.location.pathname === '/watch') {
      if (!document.getElementById(BUTTON_ID)) setTimeout(createButton, 1500);
    } else {
      const el = document.getElementById(BUTTON_ID);
      if (el) el.remove();
    }
  });
  obs.observe(document.querySelector('title') || document.head, {
    childList: true, subtree: true
  });
})();
  `;
  document.documentElement.appendChild(script);
  script.remove();
})();
