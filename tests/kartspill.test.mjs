import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Kjør nettleserskriptene med isolert lagring, uten GPS eller konto.
function game() {
  const context = vm.createContext({
    crypto, localStorage: { getItem: () => null },
    maplibregl: { Map: class { addControl() {} }, NavigationControl: class {} },
  });
  const run = (code) => vm.runInContext(code, context);
  for (const name of ['network', 'i18n', 'data', 'core', 'ui', 'map', 'market']) {
    run(readFileSync(new URL('../public/spill/' + name + '.js', import.meta.url), 'utf8'));
  }
  run('toast = () => {}; notify = () => {};');
  return run;
}

test('Ny konto har egen startkapital og tom portefølje', () => {
  const run = game();
  run('state.money = 1; state.owned.old = {}; state.perks.magnet = 3; Object.assign(state, restorePlayer(null))');
  assert.equal(run('state.money'), 5_000_000);
  assert.equal(run('ownedList().length'), 0);
  assert.equal(run('state.perks.magnet'), 0);
  assert.equal(run('restorePlayer({priceModelVersion: 3, money: 42, owned: {}, settings: {}}).settings.light'), false);
});

test('Kjøpsfilteret kontrollerer budsjett, avstand og ledige aksjer', () => {
  const run = game();
  run(`
    position = DEFAULT_CENTER;
    anchor = anchors()[0];
    const p = { id: 'test', price: 3000000, coords: position };
    nearby = [p];
    state.takenOver.test = true;
    state.money = 300000;
  `);
  assert.equal(run('affordablePlaces().length'), 1);
  assert.equal(run('state.money--; affordablePlaces().length'), 0);
  assert.equal(run('state.money++; position = [0, 0]; affordablePlaces().length'), 0);
  assert.equal(run('position = DEFAULT_CENTER; state.owned.test = {...p, level:1, share:1}; affordablePlaces().length'), 0);
});

test('Auksjon gir hele andelen eller refusjon, også nær kontantgrensen', () => {
  const run = game();
  run(`
    const p = state.owned.test = { id:'test', name:'Butikk', share:0.8 };
    const bid = { joined:true, bidder:'me', place:p, share:0.25, bid:100, mine:100 };
    state.money = cashCap() - 60;
    settleAuction(bid);
  `);
  assert.equal(run('p.share'), 0.8);
  assert.equal(run('state.money'), run('cashCap()'));
  assert.equal(run('state.pot'), 40);
  assert.equal(run('state.bidHistory[0].won'), false);
  run('settleAuction({...bid, share:0.2, done:false})');
  assert.equal(run('p.share'), 1);
  assert.equal(run('state.bidHistory[0].won'), true);
});
