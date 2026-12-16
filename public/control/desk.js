import { mobileQuery } from './floating-monitor.js';
import { more } from './more.js';
import { request } from './api.js';
import { globalState } from './live-state.js';
import { sendWsAction } from './connection.js';
import { showToast } from './shell.js';
import { initializeOrder } from './order.js';

const byId = id => document.getElementById(id);
const dialog = byId('deskDialog');
const panels = { findPanel:'Buscar y preparar', orderPanel:'Programa', practicePanel:'Ensayo privado · Sin emisión', outputPanel:'Comprobar salidas' };
function openPanel(id) {
  byId('deskHeading').textContent = panels[id];
  for (const key of Object.keys(panels)) byId(key).hidden = key !== id;
  byId('returnOrder').hidden = id !== 'findPanel';
  byId('deskMessage').textContent = '';
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
byId('closeDesk').onclick = () => dialog.close();
const auto = byId('autoBanner');
auto.checked = localStorage.getItem('cabina-banner') !== 'off';
auto.onchange = () => localStorage.setItem('cabina-banner', auto.checked ? 'on' : 'off');
const diagnostics = document.createElement('button');
diagnostics.textContent = 'Comprobar salidas';
diagnostics.onclick = () => byId('openOutputs').click();
const tools = more([diagnostics,byId('header-ip-badge'),byId('btnOpenShortcuts'),auto.parentElement], 'Más opciones de cabina');
document.querySelector('.header-controls').append(tools);
for (const type of ['Hymn','Choir']) {
  const titleOnly = byId('btnProject'+type+'TitleOnly');
  const primary = byId('btnProject'+type+'WithLyrics');
  const actions = primary.parentElement;
  actions.append(more([...actions.children].filter(el => el !== primary && el !== titleOnly), 'Más opciones del canto'));
}
byId('generateThemeButton').after(more([byId('broadcastThemeOverlayButton'),byId('clearThemeButton')], 'Más opciones del tema'));
byId('generateButton').after(more([byId('broadcastBibleOverlayButton'),byId('clearSearchButton')], 'Más opciones de la cita'));
const controls = document.querySelector('.monitor-quick-actions');
const timerOptions = [...byId('liveTimer').querySelectorAll('button')];
const hideBanner = byId('liveBanner').querySelector('button');
const extra = more([byId('undoLive'), ...timerOptions, hideBanner,
  byId('mon-btn-prev-sec'), byId('mon-btn-next-sec'), byId('endLive')], 'Más opciones de proyección');
extra.id = 'projectionOptions';
byId('monitor-status-badge').after(extra);
controls.insertBefore(byId('mon-btn-toggle-idle'),byId('mon-btn-next'));
byId('mon-btn-prev-sec').textContent = 'Estrofa anterior';
byId('mon-btn-next-sec').textContent = 'Siguiente estrofa';
byId('deskExtras').remove();
byId('outputSummary').onclick = () => byId('openOutputs').click();
initializeOrder(openPanel);
const settingsButton = document.querySelector('.monitor-card .settings-launch');
settingsButton.dataset.deskSettings = 'true';
settingsButton.textContent = 'Ajustes';
settingsButton.classList.remove('settings-launch');
const mobile = matchMedia(mobileQuery);
function layout() {
  byId('outputSummary').disabled = mobile.matches;
  extra.hidden = !mobile.matches && !globalState?.slides.length && !globalState?.canUndo && byId('liveBanner').hidden;
  if (mobile.matches) byId('openOutputs').textContent = 'Control';
  const toggle = byId('btnTogglePip');
  if (toggle.getAttribute('aria-expanded') === String(mobile.matches)) toggle.click();
  if (mobile.matches) {
    byId('mobileDesk').append(byId('deskState'), extra);
    byId('mobileDesk').append(byId('openOrder'));
    byId('mobileDesk').append(document.querySelector('[data-desk-settings]'));

    extra.querySelector('.more-actions').append(auto.parentElement);
    tools.hidden = true;
  }
  else {
    const controls = document.querySelector('.monitor-quick-actions');
    tools.querySelector('.more-actions').append(document.querySelector('[data-desk-settings]'));
    controls.before(byId('deskState'));
    byId('monitor-status-badge').after(extra);
    tools.querySelector('.more-actions').prepend(byId('openOrder'));
    tools.querySelector('.more-actions').append(auto.parentElement);
    tools.hidden = false;
  }
}
document.querySelector('[data-desk-settings]').addEventListener('click',()=>{ if (dialog.open) dialog.close(); }, true);
mobile.addEventListener('change', layout);
layout();

function command(action) {
  try { sendWsAction(action); } catch (error) { showToast(error.message); }
}
for (const btn of document.querySelectorAll('[data-command]')) btn.onclick = () => command(btn.dataset.command);
byId('endLive').onclick = () => command('END_LIVE');
window.addEventListener('control-denied', () => showToast('Este dispositivo solo puede avanzar o retroceder.'));
let serverOffset = 0;
let bannerEnds = 0;
let bannerDuration = 0;
/** @param {import('../../src/projection/contracts').LiveState} state */
function render(state) {
  const active = state.phase === 'active';
  const item = state.activeItem;
  const label = item?.title || state.displayPayload?.reference || state.displayPayload?.title || 'Contenido';
  const position = state.slides.length > 1 ? ' · ' + (state.currentSlideIndex+1) + ' de ' + state.slides.length : '';
  document.querySelector('.tv-monitor-title').textContent = mobile.matches && (active || state.hiddenByOperator) ? (active ? '' : 'Oculto · ') + label + position : 'Vista previa';
  byId('liveTitle').textContent = active ? label + position : state.slides.length ? (state.hiddenByOperator ? 'Oculto · ' : 'En pausa · ') + label + position : 'Elige contenido y pulsa Proyectar.';
  byId('outputSummary').disabled = mobile.matches;
  document.body.classList.toggle('empty-stage', !state.slides.length);
  byId('undoLive').hidden = !state.canUndo;
  byId('undoLive').disabled = !state.canUndo;
  const multiple = state.slides.length > 1;
  for (const id of ['mon-btn-prev','mon-btn-next','footer-btn-prev-slide','footer-btn-next-slide']) {
    byId(id).hidden = !multiple;
  }
  for (const id of ['mon-btn-prev-sec','mon-btn-next-sec']) {
    byId(id).hidden = !multiple || !['hymn','choir'].includes(state.contentType);
  }
  byId('endLive').hidden = !state.slides.length;
  byId('endLive').disabled = !state.slides.length;
  byId('liveTimer').hidden = !active || !['theme','bible'].includes(state.contentType);
  for (const option of timerOptions) option.hidden = byId('liveTimer').hidden;
  timerOptions[1].disabled = !state.expiresAt;
  tick();
}
function seconds(end) { return Math.max(0, Math.ceil((end - Date.now() - serverOffset)/1000)); }
function tick() {
  const t = globalState?.expiresAt;
  const n = seconds(t);
  byId('liveTimer').querySelector('time').textContent = t ? Math.floor(n/60) + ':' + String(n%60).padStart(2,'0') : 'Sin límite';
  const bannerEl = byId('liveBanner');
  const remainingMs = bannerEnds === Infinity ? Infinity : Math.max(0, bannerEnds - Date.now() - serverOffset);
  bannerEl.hidden = !bannerEnds || (bannerEnds !== Infinity && remainingMs <= 0);
  hideBanner.hidden = bannerEl.hidden;
  extra.hidden = !mobile.matches && !globalState?.slides.length && !globalState?.canUndo && hideBanner.hidden;
  if (!hideBanner.hidden) {
    const progress = bannerEnds === Infinity || bannerDuration <= 0 ? 1 : Math.max(0, Math.min(1, remainingMs / bannerDuration));
    const secs = bannerEnds === Infinity ? '∞' : String(Math.ceil(remainingMs / 1000));
    bannerEl.style.setProperty('--banner-progress', progress.toFixed(4));
    bannerEl.classList.toggle('banner-ending', bannerEnds !== Infinity && remainingMs <= 5000);
    const secEl = bannerEl.querySelector('.banner-ring-seconds');
    if (secEl) secEl.textContent = secs;
    bannerEl.querySelector('.banner-label').textContent = 'Banner OBS';
    bannerEl.setAttribute('aria-label', bannerEnds === Infinity ? 'Banner OBS activo' : `Banner OBS: ${secs} segundos restantes`);
  }
}
window.addEventListener('cabina-state', e => render(e.detail));
if (globalState) render(globalState);
window.addEventListener('overlay-active', e => {
  bannerDuration = e.detail.durationMs > 0 ? e.detail.durationMs : 0;
  bannerEnds = bannerDuration > 0 ? Date.now() + serverOffset + bannerDuration : Infinity;
  const ring = byId('liveBanner').querySelector('.banner-ring-fill');
  if (ring) {
    ring.style.transition = 'none';
    byId('liveBanner').style.setProperty('--banner-progress', '1');
    void ring.getBoundingClientRect();
    ring.style.transition = '';
  }
  tick();
});
window.addEventListener('overlay-hidden', () => { bannerEnds = 0; bannerDuration = 0; tick(); });
setInterval(tick, 500);

async function check() {
  try {
    const response = await request('/api/control/outputs', {signal: AbortSignal.timeout(4500)});
    /** @type {import('../../src/projection/contracts').OutputStatus} */
    const data = await response.json();
    serverOffset = data.now - Date.now();
    document.body.classList.toggle('slides-only',data.limited);
    const status = list => !list.length ? 'sin ventana' : list.every(r => r === data.revision) ? 'al día' : 'sincronizando';
    document.body.classList.toggle('missing-tv', !data.tv.length);
    const summary = (data.tv.length ? 'TV ' + status(data.tv) : 'TV sin ventana') + '  ·  ' + (data.overlay.length ? 'Gráficos ' + status(data.overlay) : 'OBS sin conectar');
    if (byId('outputSummary').textContent !== summary) byId('outputSummary').textContent = summary;
    byId('openOutputs').textContent = mobile.matches ? 'Control' : 'Salidas';
    byId('openOutputs').classList.toggle('warning',!data.tv.length);
    if (!dialog.open || byId('outputPanel').hidden) return;
    byId('diagnostics').replaceChildren(...[
      'Servidor conectado', 'Ventanas de TV · ' + data.tv.length + ' · ' + status(data.tv),
      'Fuentes de gráficos · ' + data.overlay.length + ' · ' + status(data.overlay),
      'Controles móviles conectados · ' + data.mobile,
      data.limited ? 'Permiso de solo navegación' : 'Control completo',
      ...await Promise.all([['Himnario','/api/himnos?q=1'],['Coro','/api/coro?q=a'],['Biblia','/api/biblia/versions'],['Presentaciones','/api/presentations']].map(async ([name,url]) => {
        try { const list = await (await request(url)).json(); return name + ' · ' + (Array.isArray(list) && !list.length ? 'sin elementos' : 'disponible'); }
        catch { return name + ' · no disponible'; }
      }))
    ].map(label => {
      const p = document.createElement('p'); p.textContent = label; return p;
    }));
  } catch {
    byId('diagnostics').textContent = byId('outputSummary').textContent = 'No se pudo comprobar la conexión. Reintentando…';
    byId('openOutputs').textContent = 'Sin confirmar';
    byId('openOutputs').classList.add('warning');
  }
}
byId('openOutputs').onclick = () => { openPanel('outputPanel'); check(); };
async function poll() {
  if (!document.hidden) await check();
  setTimeout(poll, 2500);
}
poll();
