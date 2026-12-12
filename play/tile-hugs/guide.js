'use strict';

// The practice pairs and illustrations are fixed examples, separate from the Unity board.
const configureGuide = (() => {
  const rules = document.querySelector('#rules');
  const find = selector => rules.querySelector(selector);
  const lessons = [...rules.querySelectorAll('.lesson')];
  const prev = find('#guide-prev'), next = find('#guide-next'), skip = find('#guide-skip');
  const tiles = [...rules.querySelectorAll('[data-pair]')];
  const hint = find('#practice-hint'), retry = find('#practice-retry');
  let pages = lessons.filter(page => !page.hasAttribute('data-special'));
  let current = 0;
  let selected;

  function select(tile, message) {
    selected = tile;
    for (const button of tiles) button.setAttribute('aria-pressed', String(button === tile));
    hint.textContent = message;
  }
  function resetPractice() {
    for (const tile of tiles) tile.disabled = false;
    retry.hidden = true;
    select(null, '練習　2組消してみよう');
  }
  for (const tile of tiles) {
    tile.onclick = () => {
      if (tile === selected) return select(null, '選択を取り消しました');
      if (tile.dataset.pair !== selected?.dataset.pair) {
        const name = tile.dataset.pair === 'strawberry' ? 'イチゴ' : 'クロワッサン';
        return select(tile, 'もう1枚の' + name + 'を選ぼう');
      }
      tile.disabled = selected.disabled = true;
      const remaining = tiles.find(button => !button.disabled);
      retry.hidden = !!remaining;
      select(null, remaining ? '1組消えたよ！ あと1組' : '2組とも消えたね！ 練習クリア！');
      (remaining || retry).focus({ preventScroll: true });
    };
  }
  retry.onclick = () => {
    resetPractice();
    tiles[0].focus({ preventScroll: true });
  };

  // The lines live in the same coordinate system as their endpoints at every screen size.
  function illustrate(page) {
    const board = page.querySelector('.example');
    if (board.childElementCount) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 336 144');
    svg.setAttribute('aria-hidden', 'true');
    board.append(svg);
    function add(tag, attrs) {
      const el = document.createElementNS(svg.namespaceURI, tag);
      for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
      svg.append(el);
      return el;
    }
    function sprite(name, x, y, w, h = w) {
      add('image', { href: 'art/guide-' + name + '.png', x: x-w/2, y: y-h/2, width: w, height: h });
    }
    function tile(name, x, y, w = 36) {
      sprite('base', x, y, w, w * 1.16);
      sprite(name, x, y-2, w * .8);
    }
    function label(text, x, y, size = 15, fill = '#fff7dc') {
      add('text', { x, y, 'text-anchor': 'middle', 'font-size': size, fill }).textContent = text;
    }
    function route(points, blocked = false) {
      add('polyline', { points: points.join(' '), fill: 'none', stroke: blocked ? '#ff9588' : '#83ffce',
        'stroke-width': 5, 'stroke-dasharray': blocked ? '5 8' : 'none', 'stroke-linecap': 'round' });
      for (const [cx, cy] of points.slice(1, -1)) {
        add('circle', { cx, cy, r: 6, fill: blocked ? '#ff635d' : '#ffca52', stroke: '#fffada', 'stroke-width': 2 });
      }
    }
    function arrow(x, y) {
      add('path', { d: 'M-14 0H14M4 -10L14 0 4 10', transform: 'translate(' + x + ' ' + y + ')',
        stroke: '#ffe298', 'stroke-width': 5, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    }
    switch (page.id) {
      case 'turns':
        for (const x of [112, 224]) add('path', { d: 'M' + x + ' 18v108', stroke: '#ffffff45', 'stroke-dasharray': '4 4' });
        [
          ['strawberry', [[29,57], [83,57]]],
          ['croissant', [[143,33], [143,81], [193,81]]],
          ['grapes', [[247,33], [280,33], [280,81], [313,81]]],
        ].forEach(([fruit, points], index) => {
          route(points);
          tile(fruit, ...points[0], 30);
          tile(fruit, ...points[points.length-1], 30);
          label(['まっすぐ', '1回', '2回'][index], 56 + 112 * index, 125);
        });
        break;
      case 'outside':
      case 'crates': {
        const outside = page.id === 'outside';
        if (outside) add('rect', { x: 39, y: 52, width: 258, height: 78, rx: 9,
          fill: '#ffffff12', stroke: '#fff4d5aa', 'stroke-dasharray': '5 4', 'stroke-width': 1.5 });
        route([[78,91], [78,26], [258,26], [258,91]]);
        tile('strawberry', 78, 91, 50);
        tile('strawberry', 258, 91, 50);
        if (outside) {
          tile('croissant', 138, 91, 50);
          tile('grapes', 198, 91, 50);
        } else sprite('wooden-crate', 168, 91, 59, 64);
        break;
      }
      case 'blocked':
        // Only the four-segment detour is open, even when the edge is allowed.
        route([[68,31], [118,31], [118,72], [268,72], [268,113]], true);
        ['s.gcc', 'a....', 'gaaas'].forEach((row, y) => {
          [...row].forEach((code, x) => {
            const kind = { s: 'strawberry', g: 'grapes', c: 'croissant', a: 'apple' }[code];
            if (kind) tile(kind, 68 + 50*x, 31 + 41*y, 34);
          });
        });
        break;
      case 'covers':
        route([[42,72], [42,113], [82,113]]);
        tile('croissant', 42, 72, 33);
        tile('croissant', 82, 113, 33);
        sprite('cover', 82, 72, 33, 39);
        label('?', 82, 80, 24, '#74350f');
        for (const x of [82, 254]) {
          tile('grapes', x, 31, 33);
          tile('apple', x+40, 72, 33);
        }
        arrow(168, 72);
        tile('apple', 254, 72, 33);
        break;
      case 'locks':
        route([[97,38], [239,38]]);
        tile('strawberry', 97, 38, 38);
        tile('strawberry', 239, 38, 38);
        add('rect', {x: 150, y: 20, width: 36, height: 36, rx: 7, fill: '#087565', stroke: '#83ffce', 'stroke-width': 3});
        label('A', 168, 46, 23);
        for (const x of [55, 108]) {
          sprite('case', x, 103, 48);
          label('A', x+15, 124, 15);
        }
        arrow(168, 103);
        tile('grapes', 228, 103, 44);
        tile('grapes', 281, 103, 44);
        break;
      case 'doors':
        sprite('cafe-door-open', 90, 70, 56, 80);
        route([[35,70], [145,70]]);
        tile('apple', 35, 70, 36);
        tile('apple', 145, 70, 36);
        arrow(199, 70);
        sprite('cafe-door-closed', 264, 70, 62, 85);
        break;
      case 'mice':
        route([[109,38], [227,38]]);
        sprite('cheese-bait', 168, 37, 42);
        tile('apple', 109, 38, 38);
        tile('apple', 227, 38, 38);
        sprite('peeking-mouse', 49, 100, 55);
        sprite('mouse-burrow', 111, 115, 50, 24);
        arrow(168, 103);
        sprite('mouse-burrow', 225, 115, 50, 24);
        sprite('peeking-mouse', 287, 100, 55);
        break;
    }
  }

  function show(index) {
    if (!pages[index]) return;
    current = index;
    const page = pages[current];
    for (const lesson of lessons) lesson.hidden = lesson !== page;
    illustrate(page);
    prev.disabled = index === 0;
    next.textContent = index === pages.length - 1 ? '閉じる' : '次へ ›';
    find('#guide-count').textContent = (index + 1) + ' / ' + pages.length;
    find('#guide-status').textContent = (index + 1) + 'ページ目。' + page.querySelector('h3').textContent;
    find('.guide-body').scrollTop = 0;
  }
  document.querySelector('#help').onclick = () => {
    resetPractice();
    show(0);
    rules.showModal();
  };
  find('#guide-close').onclick = () => rules.close();
  prev.onclick = () => show(current - 1);
  next.onclick = () => current === pages.length - 1 ? rules.close() : show(current + 1);
  skip.onclick = () => {
    show(pages.findIndex(page => page.hasAttribute('data-special')));
    next.focus({ preventScroll: true });
  };
  rules.onkeydown = event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      show(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  };

  return deal => {
    const lanes = deal.passages || [];
    const active = {
      covers: deal.covers.length, locks: deal.locks.length, crates: deal.tiles.includes(-2),
      doors: lanes.some(lane => lane.kind === 0), mice: lanes.some(lane => lane.kind !== 0),
    };
    const visible = pages[current];
    pages = lessons.filter(page => !page.hasAttribute('data-special') || active[page.id]);
    skip.hidden = !pages.some(page => page.hasAttribute('data-special'));
    // A player can open the guide while the board JSON is still loading.
    if (rules.open) show(pages.indexOf(visible));
  };
})();
