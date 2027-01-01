const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const repo = 'https://github.com/rickcheng600-droid/rickcheng600-droid';
const names = {tanklab:'TankLab',pulsebench:'PulseBench'};
const languages = all('[data-en]');
for (const element of languages) element.dataset.zh = element.textContent;
let lang = /^zh/i.test(navigator.language) ? 'zh' : 'en';
try {
  const saved = localStorage.getItem('rick-lab-language');
  if (saved === 'zh' || saved === 'en') lang = saved;
} catch {} // Storage can be unavailable for local files.
const tr = (zh,en) => lang === 'zh' ? zh : en;
let current;
let frame = $('iframe');
function translate(){
  document.documentElement.lang = tr('zh-CN','en');
  for (const element of languages) element.textContent = element.dataset[lang];
  $('#language span').lang = tr('en','zh-CN');
  $('#language span').textContent = tr('EN','中文');
  $('#language').ariaLabel = tr('Switch to English','切换到中文');
  $('.close').ariaLabel = tr('关闭','Close');
  for (const a of all('[data-doc]')) {
    a.href = repo + '/blob/main/' + a.dataset.doc + '/' + tr('README.zh-CN.md','README.md');
  }
  document.title = (names[current] || tr('自动化实验室','Automation Lab')) + ' · Rick’s Lab';
  labelAnimation();
  try { localStorage.setItem('rick-lab-language',lang); } catch {}
}
$('#language').onclick = () => { lang = tr('en','zh'); translate(); };

const ride = $('.art img');
const still = $('canvas');
const pause = $('.pause');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
function labelAnimation(){
  pause.ariaLabel = still.hidden ? tr('暂停动画','Pause animation') : tr('播放动画','Play animation');
  pause.title = pause.ariaLabel;
}
for (const image of all('.ride')) image.src = 'data:image/svg+xml;base64,' + files.coast;
pause.onclick = () => {
  if (!ride.complete) return;
  if (still.hidden){
    still.width = ride.naturalWidth;
    still.height = ride.naturalHeight;
    still.getContext('2d').drawImage(ride,0,0);
  }
  still.hidden = !still.hidden;
  ride.hidden = !still.hidden;
  pause.querySelector('path').setAttribute('d',still.hidden ? 'M7 5v10m6-10v10' : 'M7 5l7 5-7 5Z');
  labelAnimation();
};
motion.onchange = () => { if (!still.hidden) pause.click(); };

const modal = $('dialog');
for (const button of all('[data-open]')) button.onclick = () => {
  for (const section of all('dialog section')) section.hidden = section.id !== button.dataset.open;
  $('#modal-title').textContent = button.textContent.trim();
  modal.showModal();
  modal.scrollTop = 0;
};
$('.close').onclick = () => modal.close();
modal.onclick = event => {
  const box = modal.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) modal.close();
};

// Keep original UTF-8 bytes (including each MIT notice) for the downloads.
const content = {};
for (const link of all('[data-save]')){
  const id = link.dataset.save;
  const bytes = Uint8Array.from(atob(files[id]), c => c.charCodeAt(0));
  content[id] = new TextDecoder().decode(bytes);
  link.href = URL.createObjectURL(new Blob([bytes],{type:'text/html;charset=utf-8'}));
}
function route(){
  const hash = location.hash.slice(1);
  const next = Object.hasOwn(names,hash) ? hash : '';
  if (current === next) return;
  const previous = current;
  current = next;
  modal.close();
  $('#home').hidden = !!current;
  $('#bench').hidden = !current;
  translate();
  // A fresh frame avoids additional navigation entries and stops playback on exit.
  const fresh = document.createElement('iframe');
  if (current){
    fresh.title = names[current];
    fresh.onload = () => {
      if (fresh !== frame) return;
      const doc = fresh.contentDocument;
      const toggle = doc.getElementById('lang');
      if (!toggle) return;
      if (!doc.documentElement.lang.startsWith(lang)) toggle.click();
      toggle.addEventListener('click', () => {
        lang = doc.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
        translate();
      });
    };
    fresh.srcdoc = content[current];
  }
  frame.replaceWith(fresh);
  frame = fresh;
  if (current) {
    window.scrollTo(0,0);
    $('.bench-bar a').focus({preventScroll:true});
  } else if (previous || hash === 'labs'){
    $('#labs').scrollIntoView();
    if (previous) $('.start[href="#' + previous + '"]').focus({preventScroll:true});
  }
}
addEventListener('hashchange',route);
route();
