'use strict';

const menu = document.querySelector('.toggle');
const nav = document.querySelector('#navigation');
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('focusin', event => {
  if (!nav.contains(event.target) && event.target !== menu) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
matchMedia('(min-width: 900px)').addEventListener('change', () => setMenu(false));

// All four practice pairs share a row. A blocked pair can always go around that row's outer edge.
const tiles = [...document.querySelectorAll('.tiles button')];
const hint = document.querySelector('#hint');
const route = document.querySelector('.route');
const line = route.querySelector('polyline');
const won = document.querySelector('.won');
const reset = document.querySelector('#reset');
const names = { berry: 'いちご', bread: 'クロワッサン', coffee: 'コーヒー', donut: 'ドーナツ' };
let selected;
let drawing = false;

function select(tile, message) {
  selected = tile;
  for (const button of tiles) button.setAttribute('aria-pressed', String(button === tile));
  hint.textContent = message;
}

function connect(a, b) {
  const rect = route.getBoundingClientRect();
  const [first, last] = [tiles.indexOf(a), tiles.indexOf(b)].sort((x, y) => x - y);
  const blocked = tiles.slice(first + 1, last).some(tile => !tile.disabled);
  const center = tile => {
    const box = tile.getBoundingClientRect();
    return box.left - rect.left + box.width / 2;
  };
  const x1 = center(a), x2 = center(b);
  const topRow = first < 4;
  const y = rect.height * (topRow ? .33 : .67);
  const edge = rect.height * (topRow ? .13 : .87);
  const turns = blocked ? x1 + ',' + edge + ' ' + x2 + ',' + edge : '';
  line.setAttribute('points', [x1 + ',' + y, turns, x2 + ',' + y].join(' '));
  a.classList.add('match');
  b.classList.add('match');
  drawing = true;
  hint.textContent = 'ペアがつながりました！';
  window.setTimeout(() => {
    line.removeAttribute('points');
    const moveFocus = [a, b].includes(document.activeElement);
    for (const tile of [a, b]) {
      tile.classList.remove('match');
      tile.classList.add('is-gone');
      tile.disabled = true;
    }
    const left = tiles.filter(tile => !tile.disabled);
    won.hidden = left.length > 0;
    select(null, left.length ? 'つながった！ あと' + left.length / 2 + '組' : '4組すべて消えました！');
    if (moveFocus) (left[0] || reset).focus({ preventScroll: true });
    drawing = false;
  }, 400);
}

for (const tile of tiles) {
  tile.addEventListener('click', () => {
    if (drawing) return;
    if (tile === selected) return select(null, '同じ絵を2枚選んでね');
    if (selected && selected.dataset.pair === tile.dataset.pair) return connect(selected, tile);
    select(tile, 'もう1枚の' + names[tile.dataset.pair] + 'を選んでね');
  });
}
function startPractice() {
  won.hidden = true;
  for (const tile of tiles) {
    tile.disabled = false;
    tile.classList.remove('is-gone');
  }
  select(null, 'タイルをタップして、4組消してみよう');
}
reset.addEventListener('click', () => {
  startPractice();
  tiles[0].focus({ preventScroll: true });
});
startPractice();

const gallery = [...document.querySelectorAll('.gallery a')];
const viewer = document.querySelector('#viewer');
if (typeof viewer.showModal === 'function') {
  const image = viewer.querySelector('img');
  let current = 0;
  function show(index) {
    current = (index + gallery.length) % gallery.length;
    const link = gallery[current];
    image.src = link.href;
    image.alt = link.querySelector('img').alt;
    viewer.querySelector('span').textContent = (current + 1) + ' / ' + gallery.length;
  }
  gallery.forEach((link, index) => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(index);
      viewer.showModal();
    });
  });
  viewer.querySelector('.next').addEventListener('click', () => show(current + 1));
  viewer.querySelector('.prev').addEventListener('click', () => show(current - 1));
  viewer.querySelector('.close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') show(current + 1);
    if (event.key === 'ArrowLeft') show(current - 1);
  });
  let startX;
  image.addEventListener('touchstart', event => {
    startX = event.touches.length === 1 ? event.touches[0].clientX : null;
  });
  image.addEventListener('touchend', event => {
    if (startX == null) return;
    const dx = event.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
    startX = null;
  });
}
