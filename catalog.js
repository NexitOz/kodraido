(() => {
 const tools = document.getElementById('kr-catalog-tools');
 const q = document.getElementById('kr-catalog-query');
 const grid = document.getElementById('kr-release-grid');
 const more = document.getElementById('kr-catalog-more');
 const button = document.getElementById('kr-show-more');
 const status = document.getElementById('kr-catalog-status');
 const no = document.getElementById('kr-no-matches');
 const reset = document.getElementById('kr-reset-search');
 if (!tools || !q || !grid || !more || !button || !status || !no || !reset) return;
 const normalize = raw => raw.toLocaleLowerCase('ru').replace(/ё/g,'е').normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^a-zа-я0-9]+/g,' ').trim();
 const items = [...grid.querySelectorAll('[data-category]')].map(element => ({
   element, categories: element.dataset.category.trim().split(/\s+/),
   key: normalize([element.querySelector('h3')?.textContent,element.querySelector('.tag')?.textContent,element.dataset.collection].join(' '))
 }));
 const tabs = [...tools.querySelectorAll('[data-filter]')];
 const step = 12;
 let category = 'all', limit = step;
 const render = () => {
   const words = normalize(q.value).split(' ').filter(Boolean);
   let count = 0;
   for (const {element,categories,key} of items) {
     const hit = (category === 'all' || categories.includes(category)) && words.every(word => key.includes(word));
     if (hit) count++;
     element.hidden = !hit || count > limit;
   }
   status.textContent = count ? 'Треков: ' + Math.min(limit,count) + ' из ' + count : 'Треки не найдены';
   no.hidden = count > 0;
   more.hidden = limit >= count;
   if (!more.hidden) button.textContent = 'Показать ещё ' + Math.min(step,count-limit);
 };
 const select = name => {
   category = name;
   limit = step;
   for (const tab of tabs) tab.setAttribute('aria-pressed',String(tab.dataset.filter === name));
   render();
 };
 for (const t of tabs) t.addEventListener('click', () => select(t.dataset.filter));
 q.addEventListener('input', () => {limit=step;render()});
 button.addEventListener('click', () => {
   const prior = items.filter(item => !item.element.hidden).length;
   limit += step;
   render();
   if (more.hidden) items.filter(item => !item.element.hidden)[prior]?.element.querySelector('a,button')?.focus({preventScroll:true});
 });
 reset.addEventListener('click', () => {q.value='';select('all');q.focus()});
 grid.querySelectorAll('img').forEach(img => {
   const fallback = () => {img.style.display='none'};
   img.addEventListener('error',fallback);
   if (img.complete && img.naturalWidth===0) fallback();
 });
 render();
 status.hidden=false;
 tools.hidden=false;
})();
