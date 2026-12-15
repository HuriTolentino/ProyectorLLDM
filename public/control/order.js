import { more } from './more.js';
import { request } from './api.js';
import { showToast } from './shell.js';
import { globalState } from './live-state.js';
import { selectHymn, setHymnListCollapsed } from './hymn.js';
import { selectChoirSong, setChoirListCollapsed } from './choir.js';
import { selectPresentation } from './presentations.js';

const $ = id => document.getElementById(id);
const get = async url => (await request(url)).json();
const post = async (url, body) => (await request(url,{method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})).json();
const names = {hymn:'Himno', choir:'Coro', bible:'Biblia', presentation:'Presentación', theme:'Tema', carteleria:'Listas', idle:'Fondo'};
const entry = (type,title,id) => ({type,title,id});
/** @returns {import('../../src/projection/contracts').ServiceOrder} */
const makeOrder = () => ({name:'Reunión', items:[]});
const label = item => names[item.type] + ' · ' + item.title;
const message = text => { $('deskMessage').textContent = text; };
const button = (text, action) => {
  const el = document.createElement('button');
  el.textContent = text;
  el.onclick = async () => {
    el.disabled = true;
    try { await action(); } catch (e) { message(e.message); }
    finally { el.disabled = false; }
  };
  return el;
};
const key = 'lldm-orders-v1';
function readOrder(value) {
  if (typeof value?.name !== 'string' || !Array.isArray(value.items) || value.items.length > 500) throw Error('Programa no válido.');
  const items = value.items.map(({type,title,id}) => {
    if (!Object.hasOwn(names,type) || typeof title !== 'string' || title.length > 500 ||
        !['string','number'].includes(typeof id)) throw Error('Elemento del programa no válido.');
    return entry(type,title,id);
  });
  return {name:value.name.slice(0,80), items};
}
function reference(item) {
  const match = /^(.+?)\s+(\d+)(?:[:.](\d+(?:-\d+)?))?$/.exec(item.title);
  if (!match) throw Error('Usa una referencia como Juan 3:16.');
  return {book:match[1],chapter:match[2],verse:match[3] || '', version:item.id,mode:match[3] ? 'text':'citation'};
}
function payload(item) {
  switch(item.type) {
    case 'hymn': return {hymnId:item.id, startIndex:1, announce:true};
    case 'choir': return {choirId:item.id, startIndex:1, announce:true};
    case 'bible': return reference(item);
    case 'theme': return {title:item.title};
    case 'presentation': return {presentationId:item.id};
    case 'carteleria': return {loop:true};
    case 'idle': return {action:'SET_IDLE'};
    default: throw Error('Tipo no disponible.');
  }
}
async function presentation(item) {
  const pres = (await get('/api/presentations')).find(p => p.id === item.id);
  if (!pres) throw Error('Importa la presentación en esta computadora primero.');
  return pres;
}
async function preview(item) {
  switch (item.type) {
    case 'hymn': case 'choir':
      return (await get('/api/' + (item.type === 'hymn' ? 'himnos/' : 'coro/') + encodeURIComponent(item.id))).slides;
    case 'bible': return (await post('/api/control/preview-bible',reference(item))).slides;
    case 'presentation': return (await presentation(item)).slides.map(s=>({...s,type:'presentation'}));
    case 'theme': return [{type:'theme',badge:'TEMA',title:item.title,lines:[item.title],text:item.title}];
    case 'carteleria': return (await get('/api/control/preview-lists')).slides;
    case 'idle': return [{type:'idle'}];
  }
}
export function initializeOrder(open) {
  let orders = [makeOrder()], active = 0, favorites = [], recent = [];
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.orders?.length) ({orders,active,favorites,recent} = saved);
  } catch { showToast('No se pudo leer el programa local.'); }
  const order = () => orders[active];
  function save() {
    try { localStorage.setItem(key,JSON.stringify({orders,active,favorites,recent})); }
    catch { showToast('No se pudo guardar. Exporta el programa para conservarlo.'); }
  }
  const dialog = $('deskDialog');
  const query = $('globalQuery');
  function remember(item) {
    recent = [item,...recent.filter(x=>label(x)!==label(item))].slice(0,8);
    save();
  }
  async function prepare(item) {
    const tab = {hymn:'himnario',choir:'coro',presentation:'presentacion',theme:'biblia',bible:'biblia',carteleria:'carteleria'}[item.type];
    if (!tab) return;
    const data = ['hymn','choir'].includes(item.type) ? await get('/api/' + (item.type==='hymn'?'himnos/':'coro/') + encodeURIComponent(item.id)) : null;
    if (item.type==='presentation') await selectPresentation(await presentation(item));
    if (item.type==='hymn') await selectHymn(data.hymn);
    if (item.type==='choir') await selectChoirSong(data.song);
    if (item.type==='theme') {
      $('themeInput').value = item.title;
      $('themeInput').dispatchEvent(new Event('input',{bubbles:true}));
    }
    if (item.type==='bible') {
      const r = reference(item);
      $('searchBook').value = r.book;
      $('chapter').value = r.chapter;
      $('verse').value = r.verse;
      window.dispatchEvent(new Event('capture-shared-drafts'));
    }
    remember(item);
    dialog.close();
    document.querySelector('[data-tab="tab-'+tab+'"]').click();
    if (item.type==='bible') $('verse').focus();
    if (data) {
      const input = item.type==='hymn' ? $('hymnSearchInput') : $('choirSearchInput');
      input.blur();
      if (item.type==='hymn') setHymnListCollapsed(true);
      else setChoirListCollapsed(true);
      (item.type==='hymn' ? $('btnProjectHymnWithLyrics') : $('btnProjectChoirWithLyrics')).focus();
    }
  }
  let sending = false;
  async function project(index) {
    const item = order().items[index];
    if (!item || sending) return;
    sending = true;
    try {
      await post(item.type==='idle' ? '/api/control/action' : '/api/project/'+item.type,payload(item));
      remember(item);
      renderOrder();
      dialog.close();
      showToast('Enviado · ' + label(item));
    } finally { sending=false; }
  }
  function add(item) {
    if (order().items.length >= 500) throw Error('El programa está lleno.');
    order().items.push(item);
    save();
    message('Agregado a ' + order().name + ' · ' + item.title);
  }
  let slides = [], page = 0, origin;
  function showPage() {
    const slide = slides[page];
    if (!slide) return;
    $('practicePrev').disabled = !page;
    $('practiceNext').disabled = page===slides.length-1;
    $('practicePage').textContent = (page+1)+' / '+slides.length;
    $('practiceScreen').contentWindow?.postMessage({type:'LYRICS_PREVIEW', slide:{
      ...slide,phase:slide.type==='idle'?'idle':'active', title:slide.title || slide.choirTitle || slide.hymnTitle || slide.reference || '',
      currentSlideIndex:page,totalSlides:slides.length,bibleStyle:globalState?.settings?.lyrics?.bible
    }},location.origin);
  }
  $('practicePrev').onclick = () => { if(page>0){page--;showPage();} };
  $('practiceNext').onclick = () => { if(page+1<slides.length){page++;showPage();} };
  $('practiceBack').onclick = () => open(origin);
  async function rehearse(item) {
    const data = await preview(item);
    if (!dialog.open || !data?.length) throw Error('Sin diapositivas disponibles.');
    slides = data;
    page = 0;
    origin = $('findPanel').hidden ? 'orderPanel' : 'findPanel';
    open('practicePanel');
    $('practiceLabel').textContent = label(item);
    const screen = $('practiceScreen');
    screen.onload = showPage;
    screen.src = '/pantalla?lyricsPreview=1&practice=1';
  }
  dialog.addEventListener('close',()=>{ slides=[]; $('practiceScreen').removeAttribute('src'); });
  function row(item, index) {
    const el = document.createElement(index===undefined?'div':'li');
    el.className='order-row';
    const title = document.createElement('strong');
    title.textContent = label(item);
    el.append(title);
    if (index===undefined) {
      if (item.type!=='idle') el.append(button('Preparar',()=>prepare(item)));
      el.append(button('Añadir al programa',()=>add(item)));
      const liked = favorites.some(x=>label(x)===label(item));
      const star = button(liked?'★':'☆',()=> {
        favorites = liked ? favorites.filter(x=>label(x)!==label(item)) : [...favorites,item];
        save(); search();
      });
      star.setAttribute('aria-label', (liked?'Quitar de favoritos ':'Añadir a favoritos ')+item.title);
      el.append(star);
    } else {
      const plan = order();
      title.textContent = (index+1)+'. '+title.textContent;
      el.draggable=true;
      el.ondragstart=e=>e.dataTransfer.setData('application/x-order',String(index));
      el.ondragover=e=>e.preventDefault();
      el.ondrop=e=>{ e.preventDefault(); const from=e.dataTransfer.getData('application/x-order'); if(from!=='') move(Number(from),index); };
      const up=button('↑',()=>move(index,index-1)), down=button('↓',()=>move(index,index+1));
      up.disabled=!index; down.disabled=index===plan.items.length-1;
      up.setAttribute('aria-label','Subir '+item.title); down.setAttribute('aria-label','Bajar '+item.title);
      el.append(up,down,button('Quitar',()=>{
        plan.items.splice(index,1);
        renderOrder();
      }));
    }
    el.append(button('Ensayar',()=>rehearse(item)));
    if(index!==undefined) el.append(button(item.type==='idle'?'Mostrar fondo':'Proyectar',()=>project(index)));
    const secondary = [...el.querySelectorAll('button')].filter(btn =>
      index === undefined ? btn.textContent !== 'Preparar' && !(item.type==='idle' && btn.textContent==='Añadir al programa')
        : !['Proyectar','Mostrar fondo'].includes(btn.textContent));
    el.append(more(secondary, 'Más opciones de '+item.title));
    return el;
  }
  function move(from,to) {
    const plan=order();
    if(!plan.items[from] || !plan.items[to]) return;
    plan.items.splice(to,0,plan.items.splice(from,1)[0]);
    renderOrder();
  }
  function renderOrder() {
    $('orderName').value=order().name;
    $('orders').replaceChildren(...orders.map((p,i)=>new Option(p.name,i,false,i===active)));
    $('orderRows').replaceChildren(...order().items.map(row));
    if (!order().items.length) $('orderRows').textContent='Agrega un canto, una cita o una presentación para empezar.';
    save();
  }
  function showOrder(){ open('orderPanel'); renderOrder(); }
  $('orderPanel').querySelector('.desk-actions').append(more(
    [$('newOrder'),$('copyOrder'),$('exportOrder'),$('importOrder')], 'Administrar programas','Organizar'));
  $('openOrder').onclick=$('returnOrder').onclick=showOrder;
  $('orders').onchange=e=>{active=Number(e.target.value); renderOrder();};
  $('orderName').onchange=e=>{order().name=e.target.value.trim()||'Reunión';renderOrder();};
  function insert(plan){ active=orders.push(plan)-1;renderOrder(); }
  $('newOrder').onclick=()=>{insert(makeOrder());$('orderName').select();};
  $('copyOrder').onclick=()=>insert({...structuredClone(order()),name:order().name+' (copia)'});
  $('exportOrder').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(order())],{type:'application/json'}));
    a.download=order().name+'.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  $('importOrder').onclick=()=>$('orderFile').click();
  $('orderFile').onchange=async e=>{
    const file=e.target.files[0]; if(!file)return;
    try {
      if(file.size>1000000)throw Error('El archivo supera 1 MB.');
      insert(readOrder(JSON.parse(await file.text())));
    } catch {message('Archivo inválido. Elige un programa exportado desde la cabina.');}
    e.target.value='';
  };
  let seq=0, timer;
  async function search(){
    const current=++seq, q=query.value.trim(), encoded=encodeURIComponent(q);
    const results=$('globalResults');
    results.replaceChildren(); message('');
    function section(name,items){
      if(!items.length)return;
      const h=document.createElement('h3'); h.textContent=name;
      results.append(h,...items.map(item=>row(item)));
    }
    const basics=[entry('idle','Fondo institucional',''),entry('carteleria','Avisos y lista semanal','')];
    if(!q){ section('Favoritos',favorites);section('Recientes',recent);section('Accesos',basics);return; }
    const version=$('bibleVersionSelect').value || 'RVR1960';
    const [hymns,choir,pres,verses]=await Promise.allSettled([
      get('/api/himnos?q='+encoded),get('/api/coro?q='+encoded),get('/api/presentations'),
      q.length>=3 ? get('/api/biblia/search?limit=4&version='+encodeURIComponent(version)+'&q='+encoded) : null
    ]);
    if(current!==seq)return;
    if ([hymns,choir,pres,verses].some(r=>r.status==='rejected')) message('Algún catálogo no respondió. Vuelve a buscar.');
    if(/^.+?\s+\d+(?:[:.]\d+(?:-\d+)?)?$/.test(q))section('Referencia',[entry('bible',q,version)]);
    section('Himnario',(hymns.value||[]).slice(0,6).map(x=>entry('hymn',(x.number||'')+' '+x.title,x.number||x.id)));
    section('Coro',(choir.value||[]).slice(0,5).map(x=>entry('choir',x.title,x.id||x.number)));
    const matches=x=>x.title.toLowerCase().includes(q.toLowerCase());
    section('Presentaciones',(pres.value||[]).filter(matches).slice(0,5).map(x=>entry('presentation',x.title,x.id)));
    section('Texto bíblico',(verses.value?.results||[]).map(x=>entry('bible',x.book+' '+x.chapter+':'+x.verse,version)));
    section('Otros',[...basics.filter(matches),entry('theme',q,'')]);
  }
  query.oninput=()=>{ seq++; clearTimeout(timer); $('globalResults').replaceChildren();timer=setTimeout(search,160); };
  function find(){open('findPanel');query.value='';query.focus();search();}
  $('findContent').onclick=$('addOrder').onclick=find;
  window.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open],.lyrics-modal-overlay[style*="flex"]')){
      e.preventDefault();find();
    }
  });
  save();
}
