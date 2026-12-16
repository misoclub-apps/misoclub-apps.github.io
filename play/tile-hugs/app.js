'use strict';

const $ = selector => document.querySelector(selector);
let player;
let stage;
let trial;
let round = 0;
let waiting;
let sound = true;
let reaction;
const mascot = $('#mascot');
// A 140 ms blink can end before the first image request completes over the network.
const blinkFrame = new Image();
function prepareBlink() {
  if (mascot.offsetWidth && !blinkFrame.src) blinkFrame.src = 'art/blink.png';
}
function idle() {
  clearTimeout(reaction);
  mascot.src = 'art/idle.png';
}
function react(pose, duration) {
  clearTimeout(reaction);
  mascot.src = 'art/' + pose + '.png';
  reaction = setTimeout(idle, duration);
}
window.addEventListener('tilehugs-reaction', event => react('smile', event.detail));
setInterval(() => {
  if (document.body.dataset.state === 'playing' && mascot.offsetWidth && mascot.src.endsWith('/idle.png')) {
    prepareBlink();
    if (blinkFrame.complete && blinkFrame.naturalWidth) react('blink', 140);
  }
}, 4500);

// Restart the idle delay when the board is visible again, including after Esc.
function syncHintPause() {
  const paused = document.hidden || !!$('dialog[open]');
  player?.SendMessage('Challenge', 'PauseHints', Number(paused));
}
const dialogs = new MutationObserver(syncHintPause);
for (const dialog of document.querySelectorAll('dialog')) dialogs.observe(dialog, { attributeFilter: ['open'] });
document.addEventListener('visibilitychange', syncHintPause);

$('#sound').onclick = () => {
  sound = !sound;
  $('#sound').setAttribute('aria-pressed', String(sound));
  $('#sound').textContent = sound ? '効果音 オン' : '効果音 オフ';
  player?.SendMessage('Challenge', 'Sound', Number(sound));
};
$('#restart').onclick = () => $('#confirm').showModal();
$('#reload').onclick = () => location.reload();
$('#result').oncancel = event => event.preventDefault();
function enableClearReport() {
  // One immutable board per page. Retrying keeps the report until the page reloads.
  const text = `Tile Hugsの${stage}面、クリアできたよ！\nあなたも同じ面に挑戦してみてね！`;
  const url = 'https://misoclub.pro/play/tile-hugs/?c=' + challengeKey();
  const message = text + '\n' + url;
  for (const button of document.querySelectorAll('.report')) {
    button.hidden = false;
    button.onclick = async () => {
      if (navigator.share) {
        try {
          await navigator.share({ text, url });
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
        }
      }
      $('#share textarea').value = message;
      $('#share-line').href = 'https://social-plugins.line.me/lineit/share?url=' + encodeURIComponent(url) +
        '&text=' + encodeURIComponent(text);
      $('#share-x').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(message);
      $('#share [role="status"]').textContent = '';
      $('#share').showModal();
    };
  }
}
$('#copy-report').onclick = async () => {
  const field = $('#share textarea');
  const status = $('#share [role="status"]');
  try {
    await navigator.clipboard.writeText(field.value);
    status.textContent = 'コピーしました！';
  } catch {
    field.focus();
    field.select();
    status.textContent = '上の文章を選択してコピーしてください。';
  }
};
for (const button of document.querySelectorAll('.more')) {
  button.onclick = () => $('#stores').showModal();
}
for (const button of document.querySelectorAll('.retry')) {
  button.onclick = event => {
    event.preventDefault();
    button.closest('dialog').close();
    idle();
    player.SendMessage('Challenge', 'Retry');
  };
}

function fail(message) {
  clearTimeout(waiting);
  document.body.dataset.state = 'error';
  $('#restart').disabled = true;
  $('#loading p').textContent = typeof message === 'string' ? message :
    '盤面を開けませんでした。ブラウザと通信環境をご確認ください。';
  $('#loading').hidden = false;
  $('progress').hidden = true;
  $('#reload').hidden = false;
}

window.addEventListener('tilehugs', ({ detail: { state, remaining } }) => {
  if (state === 'error') return fail();
  if (!$('#loading').hidden) {
    clearTimeout(waiting);
    performance.mark('tile-hugs-ready');
    $('#loading').hidden = true;
    $('#restart').disabled = false;
    prepareBlink();
    for (const frame of document.querySelectorAll('[data-clap]')) {
      frame.src = 'art/clap-' + frame.dataset.clap + '.png';
    }
  }
  document.body.dataset.state = state;
  $('#pairs').textContent = remaining / 2;
  if (state === 'playing') return;
  const clear = state === 'clear';
  clearTimeout(reaction);
  mascot.src = clear ? 'art/celebrate.png' : 'art/disappointed.png';
  $('#outcome').textContent = clear ? stage + '面クリア！' : '手詰まりです';
  $('#result .retry').textContent = clear ? 'もう一度遊ぶ' : '同じ面に再挑戦';
  if (trial) trial.result(round, clear);
  else if (clear) enableClearReport();
  $('#result').showModal();
});

function challengeKey() {
  // Previously shared paths always take precedence over query parameters.
  const legacy = /^\/play\/tile-hugs\/c\/([0-9a-f]{32})\/?$/.exec(location.pathname);
  if (legacy) return legacy[1];
  if (location.pathname !== '/play/tile-hugs/') return null;
  const keys = new URLSearchParams(location.search).getAll('c');
  return keys.length === 1 && /^[0-9a-f]{32}$/.test(keys[0]) ? keys[0] : null;
}

function advanceTrial(index) {
  if (!trial || document.body.dataset.state !== 'clear' || !$('#result').open) return;
  $('#result').close();
  document.body.dataset.state = 'loading';
  $('#restart').disabled = true;
  $('#loading').hidden = false;
  $('#loading p').textContent = '盤面を準備中…';
  $('progress').hidden = true;
  idle();
  round = index;
  openRound().catch(() => fail());
}

async function openRound() {
  const key = trial ? trial.keys[round] : challengeKey();
  const invalid = 'このリンクでは遊べません。送られてきたURLをもう一度確認してください。';
  if (!key) return fail(invalid);
  $('#reload').hidden = true;
  // Cover all loading stages, including the first frame after Unity starts.
  waiting = setTimeout(() => {
    $('#loading p').textContent = '表示に時間がかかっています。待っても開かない場合は再読み込みしてください。';
    $('#reload').hidden = false;
  }, 15000);
  const response = await fetch('boards/' + key + '.json');
  if (response.status === 404) return fail(invalid);
  if (!response.ok) return fail();
  const deal = await response.json();
  stage = trial ? round + 1 : deal.stage;
  $('#stage').textContent = stage;
  if (typeof configureGuide === 'function') configureGuide(deal);
  if (trial) trial.prepare(round);
  else document.title = 'Tile Hugs｜' + stage + '面';
  if (!player) {
    $('#game').addEventListener('webglcontextlost', fail);
    player = await createUnityInstance($('#game'), {
      dataUrl: 'Build/game.data?v=6',
      frameworkUrl: 'Build/game.framework.js?v=6',
      codeUrl: 'Build/game.wasm?v=6',
      companyName: 'Misoclub',
      productName: 'Tile Hugs',
      productVersion: '1.0',
      devicePixelRatio: Math.min(devicePixelRatio, 2),
    }, value => { $('progress').value = value; });
  }
  await new Promise(requestAnimationFrame);
  player.SendMessage('Challenge', trial ? 'OpenTrial' : 'Open', JSON.stringify(deal));
  syncHintPause();
  if (!sound) player.SendMessage('Challenge', 'Sound', 0);
}

async function start() {
  const entry = $('#trial-script');
  if (entry) trial = createTrial(entry.dataset.keys.split(','), advanceTrial);
  await openRound();
}

start().catch(error => {
  console.error(error);
  fail();
});
