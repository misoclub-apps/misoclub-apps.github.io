'use strict';

// Only add listings here once they are publicly available.
const stores = [
  { name: 'App Store', url: null },
  { name: 'Google Play', url: null },
];
const $ = selector => document.querySelector(selector);
let player;
let stage;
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
for (const { name, url } of stores) {
  const item = document.createElement(url ? 'a' : 'p');
  if (url) {
    item.href = url;
    item.rel = 'noreferrer';
    item.textContent = name + ' で見る';
  } else {
    item.textContent = name + '　公開準備中';
  }
  $('#list').append(item);
}
$('#help').onclick = () => $('#rules').showModal();
$('#sound').onclick = () => {
  sound = !sound;
  $('#sound').setAttribute('aria-pressed', String(sound));
  $('#sound').textContent = sound ? '効果音 オン' : '効果音 オフ';
  player?.SendMessage('Challenge', 'Sound', Number(sound));
};
$('#restart').onclick = () => $('#confirm').showModal();
$('#reload').onclick = () => location.reload();
$('#result').oncancel = event => event.preventDefault();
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

function fail() {
  clearTimeout(waiting);
  document.body.dataset.state = 'error';
  $('#restart').disabled = true;
  $('#loading p').textContent = '盤面を開けませんでした。ブラウザと通信環境をご確認ください。';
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
  $('#result').showModal();
});

async function openChallenge() {
  const match = /^\/play\/tile-hugs\/c\/([0-9a-f]{32})\/?$/.exec(location.pathname);
  if (!match) return fail();
  const response = await fetch('boards/' + match[1] + '.json');
  if (!response.ok) return fail();
  const deal = await response.json();
  stage = deal.stage;
  $('#stage').textContent = stage;
  $('#covers').hidden = !deal.covers.length;
  $('#locks').hidden = !deal.locks.length;
  document.title = 'Tile Hugs｜' + stage + '面';
  $('#game').addEventListener('webglcontextlost', fail);
  player = await createUnityInstance($('#game'), {
    dataUrl: 'Build/game.data',
    frameworkUrl: 'Build/game.framework.js',
    codeUrl: 'Build/game.wasm',
    companyName: 'Misoclub',
    productName: 'Tile Hugs',
    productVersion: '1.0',
    devicePixelRatio: Math.min(devicePixelRatio, 2),
  }, value => { $('progress').value = value; });
  // The loader can finish before the browser presents the first frame.
  waiting = setTimeout(() => {
    $('#loading p').textContent = '表示に時間がかかっています。待っても開かない場合は再読み込みしてください。';
    $('#reload').hidden = false;
  }, 15000);
  await new Promise(requestAnimationFrame);
  player.SendMessage('Challenge', 'Open', JSON.stringify(deal));
  if (!sound) player.SendMessage('Challenge', 'Sound', 0);
}

openChallenge().catch(error => {
  console.error(error);
  fail();
});
