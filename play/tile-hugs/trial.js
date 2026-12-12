'use strict';

// Loaded only by /trial/. Its three keys come from the verified Pages export,
// never from the URL or the developer's stage selector.
function createTrial(keys, advance) {
  const rounds = [
    { title: '同じ絵を2枚タップ', tip: '線は縦と横につながるよ。<br>曲がれるのは2回まで！' },
    { title: '外側も使ってつなごう', tip: '間にほかの牌があっても、<br>外側を回れるよ。' },
    { title: 'どの2枚から消す？', tip: '同じ絵が4枚あったら、<br>残る2枚も見てみよう！' },
  ];
  if (keys.length !== rounds.length || !keys.every(key => /^[a-f0-9]{32}$/.test(key)))
    throw new Error('Invalid trial boards');

  document.body.classList.add('trial');
  $('h1').innerHTML = '<span>おためし</span> <b id="stage">1</b><small> / 3</small>';
  $('#tray').insertAdjacentHTML('beforeend', `
    <div id="trial-heading">
      <div id="trial-meter" aria-hidden="true"><i></i><i></i><i></i></div>
      <h2></h2>
    </div>`);
  $('#tray').append($('aside'));
  $('#again').textContent = 'この面をやり直す？';
  $('#outcome').insertAdjacentHTML('afterend', `
    <p id="trial-message"></p>
    <button class="green" id="trial-next" hidden>次の面へ ›</button>`);
  $('#result').insertAdjacentHTML('beforeend', '<button id="trial-replay" hidden>1面目からもう一度</button>');
  $('#list').insertAdjacentHTML('beforebegin', `
    <p>アプリ版は3,000面以上。迷ったらヒントを見たり、1手戻して考え直したりできます。</p>`);
  $('#list').insertAdjacentHTML('afterend', `
    <a href="https://misoclub.pro/apps/tile-hugs/" target="_blank" rel="noopener noreferrer">公式サイトで見る ↗</a>`);
  $('#stores h2').textContent = 'Tile Hugs アプリ版';
  for (const button of document.querySelectorAll('.more')) button.firstChild.textContent = 'アプリ版について';

  function prepare(index) {
    document.title = 'Tile Hugs｜3面おためし';
    $('#trial-heading h2').textContent = rounds[index].title;
    $('aside p').innerHTML = rounds[index].tip;
    document.querySelectorAll('#trial-meter i').forEach((step, i) => step.classList.toggle('filled', i <= index));
  }

  function result(index, clear) {
    const last = clear && index === rounds.length - 1;
    const hasNext = clear && !last;
    $('#trial-next').hidden = !hasNext;
    $('#trial-replay').hidden = !last;
    $('#result .retry').hidden = last;
    $('#result .more').classList.toggle('green', last);
    $('#result .retry').classList.toggle('green', !clear);
    if (!clear) {
      $('#trial-message').textContent = '同じ絵が4枚あるときは、別の2枚から消してみよう。この面からやり直せます。';
      return;
    }
    $('#outcome').textContent = last ? '全3面クリア！' : (index + 1) + '面目クリア！';
    if (last) {
      $('#trial-message').textContent = '遊んでくれてありがとう！ アプリ版では、扉やネズミが登場する3,000面以上のパズルに挑戦できます。';
      $('#trial-replay').onclick = () => advance(0);
    } else {
      $('#trial-message').textContent = index === 0 ? '次は、少し広い盤面に挑戦！' : '最後は26組に挑戦！ 消す順番がカギだよ。';
      $('#trial-next').onclick = () => advance(index + 1);
      $('#result .retry').textContent = 'この面をもう一度';
    }
  }
  return { keys, prepare, result };
}
