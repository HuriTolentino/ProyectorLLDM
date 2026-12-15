import { initializeFloatingMonitor } from './floating-monitor.js';

let serverConnected = false;
let screenConnected = false;
let serverRevision = -1;
let screenRevision = -1;

let syncWarning;
function refreshConnection() {
  const notice = document.getElementById('tv-connection');
  const synchronized = serverConnected && screenConnected && screenRevision === serverRevision;
  notice.classList.toggle('connected', synchronized);
  if (synchronized || !serverConnected || !screenConnected) {
    clearTimeout(syncWarning);
    syncWarning = null;
    notice.hidden = synchronized;
  } else if (!syncWarning) {
    syncWarning = setTimeout(() => { notice.hidden = false; }, 1200);
  }
  notice.textContent = synchronized ? '' : !serverConnected ? 'Servidor desconectado. Reconectando…' : !screenConnected ? 'Vista previa desconectada' : 'Actualizando vista previa…';
  document.getElementById('preview-frame-container').classList.toggle('output-unconfirmed', !synchronized);
}

export function updateConnection(connected) {
  serverConnected = connected;
  refreshConnection();
}

export function updateLiveMonitor(state) {
  serverRevision = state.revision ?? 0;
  const hasContent = state.slides.length > 0;
  const active = state.phase === 'active';
  for (const id of ['btn-toggle-idle', 'mon-btn-toggle-idle', 'footer-btn-background']) {
    const button = document.getElementById(id);
    button.disabled = !active && !hasContent;
    button.querySelector('span').textContent = active ? 'Ocultar' : 'Reanudar';
    button.title = active ? 'Ocultar en TV y conservar la posición' : 'Mostrar en TV desde la posición guardada';
    button.removeAttribute('aria-label');
    const icon = button.querySelector('svg');
    if (icon.dataset.mode !== state.phase) {
      icon.dataset.mode = state.phase;
      icon.setAttribute('aria-hidden','true');
      icon.innerHTML = active
        ? '<path d="M3 3l18 18M9.5 4.3A12 12 0 0 1 12 4c6 0 10 8 10 8a20 20 0 0 1-3 4M6 6a20 20 0 0 0-4 6s4 8 10 8c2 0 4-.6 5.5-1.6M9 9a4 4 0 0 0 6 6"/>'
        : '<path d="M2 12s4-8 10-8 10 8 10 8-4 8-10 8-10-8-10-8Z"/><circle cx="12" cy="12" r="3"/>';
    }
  }
  document.body.classList.toggle('tv-idle', !active);
  for (const prefix of ['mon-btn-', 'footer-btn-']) {
    document.getElementById(prefix + 'prev-sec').disabled = !hasContent || state.currentSlideIndex === 0;
    document.getElementById(prefix + 'next-sec').disabled = !hasContent || state.currentSlideIndex >= state.slides.length - 1;
  }
  const nav = {
    'mon-btn-prev': !hasContent || (state.currentSlideIndex === 0 && !state.isLooping),
    'mon-btn-next': !hasContent || (state.currentSlideIndex >= state.slides.length - 1 && !state.isLooping),
    'footer-btn-prev-slide': !hasContent || (state.currentSlideIndex === 0 && !state.isLooping),
    'footer-btn-next-slide': !hasContent || (state.currentSlideIndex >= state.slides.length - 1 && !state.isLooping)
  };
  for (const [id, disabled] of Object.entries(nav)) {
    const button = document.getElementById(id);
    if (button) button.disabled = disabled;
  }
  refreshConnection();
}

export function initializeMonitors() {
  const tv = document.getElementById('preview-iframe');
  const overlay = document.getElementById('preview-overlay-iframe');
  tv.addEventListener('load', () => {
    screenConnected = false;
    tv.contentWindow.postMessage({ type: 'REQUEST_TV_STATUS' }, location.origin);
    refreshConnection();
  });
  // The frame can finish loading before this module is initialized.
  tv.contentWindow.postMessage({ type: 'REQUEST_TV_STATUS' }, location.origin);
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== tv.contentWindow || event.data?.type !== 'TV_OUTPUT_STATUS') return;
    screenConnected = event.data.connected;
    screenRevision = event.data.revision;
    refreshConnection();
  });
  const toggle = document.getElementById('btnTogglePip');
  toggle.setAttribute('aria-expanded', 'true');
  toggle.addEventListener('click', () => {
    const collapsed = document.querySelector('.monitor-card').classList.toggle('pip-collapsed');
    document.querySelector('.right-monitor-column').classList.toggle('pip-minimized', collapsed);
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.title = collapsed ? 'Expandir vista de TV' : 'Minimizar vista de TV';
  });
  document.querySelectorAll('[data-output-url]').forEach(node => {
    node.textContent = new URL(node.dataset.outputUrl, location.origin).href;
  });
  initializeFloatingMonitor();
}
