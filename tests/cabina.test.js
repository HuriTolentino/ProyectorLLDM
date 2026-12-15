const {test} = require('node:test');
const assert = require('node:assert/strict');
const { createActionHandler } = require('../src/projection/actions');
const { createHistory } = require('../src/projection/history');
const { createProjectionTimeout } = require('../src/projection/timeout');

test('mostrar fondo, reanudar, finalizar y deshacer preservan la preparación', () => {
  const workspace = {drafts:{themeInput:'Siguiente'}, selections:{choir:{id:12}}};
  const expected = structuredClone(workspace);
  const state = { workspace, slides:[{},{}], phase:'active', contentType:'hymn', activeItem:{id:1},currentSlideIndex:0 };
  const history = createHistory(state);
  history.observe();
  const run = createActionHandler({projectionState:state, broadcastState:history.observe});
  for (const action of ['NEXT_SLIDE','SET_IDLE','SET_ACTIVE','END_LIVE']) {
    run({action});
    assert.deepEqual(state.workspace,expected);
  }
  assert.equal(state.slides.length,0);
  assert.ok(history.restore());
  assert.equal(state.currentSlideIndex,1);
  assert.equal(state.phase,'active');
  assert.equal(state.contentType,'hymn');
  assert.deepEqual(state.workspace,expected);
});
test('el temporizador respeta mantener, extender y cancelar sin cambiar el borrador', () => {
  const state = {phase:'active',contentType:'theme',activeItem:{title:'A'},settings:{graphics:{themeDurationSeconds:60}},workspace:{drafts:{themeInput:'B'}}};
  const timer = createProjectionTimeout({state,onExpire:()=>assert.fail('Expiración inesperada')});
  timer.observe();
  const deadline=state.expiresAt;
  timer.adjust(false);
  assert.ok(Math.abs(state.expiresAt-deadline-30000)<100);
  timer.adjust(true);
  timer.observe();
  assert.equal(state.expiresAt,null);
  timer.adjust(false);
  assert.ok(state.expiresAt>Date.now());
  state.phase='idle';
  timer.observe();
  assert.equal(state.expiresAt,null);
  assert.equal(state.workspace.drafts.themeInput,'B');
});

test('ocultar un canto permite elegir otra estrofa en privado antes de reanudar', () => {
  const state = {revision:8, slides:[{},{},{}], phase:'active',contentType:'hymn',activeItem:{id:1},currentSlideIndex:1};
  const run = createActionHandler({projectionState:state,broadcastState:()=>state.revision++});
  run({action:'SET_IDLE'});
  run({action:'NEXT_SLIDE'});
  assert.equal(state.phase,'idle');
  assert.equal(state.currentSlideIndex,2);
  assert.equal(run({action:'SELECT_HIDDEN',index:0,revision:8}),false);
  run({action:'SELECT_HIDDEN',index:1,revision:state.revision});
  assert.equal(state.phase,'idle');
  run({action:'SET_ACTIVE'});
  assert.equal(state.phase,'active');
  assert.equal(state.currentSlideIndex,1);
  assert.equal(state.hiddenByOperator,false);
});
