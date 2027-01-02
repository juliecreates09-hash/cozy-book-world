/* Cozy Book World — distinct language and Amazon marketplace selection.
   No geolocation, no extra tracking, no prices, no third-party redirect. */
(function () {
  'use strict';
  const entries = [
    { id:'DE', host:'www.amazon.de', names:{de:'Deutschland / Österreich',en:'Germany / Austria',es:'Alemania / Austria'} },
    { id:'US', host:'www.amazon.com', names:{de:'USA',en:'United States',es:'Estados Unidos'} },
    { id:'CA', host:'www.amazon.ca', names:{de:'Kanada',en:'Canada',es:'Canadá'} },
    { id:'GB', host:'www.amazon.co.uk', names:{de:'Großbritannien',en:'United Kingdom',es:'Reino Unido'} },
    { id:'ES', host:'www.amazon.es', names:{de:'Spanien',en:'Spain',es:'España'} },
    { id:'FR', host:'www.amazon.fr', names:{de:'Frankreich',en:'France',es:'Francia'} },
    { id:'BE', host:'www.amazon.com.be', kindle:'FR', names:{de:'Belgien',en:'Belgium',es:'Bélgica'} },
    { id:'IE', host:'www.amazon.ie', kindle:'GB', names:{de:'Irland',en:'Ireland',es:'Irlanda'} },
    { id:'IT', host:'www.amazon.it', names:{de:'Italien',en:'Italy',es:'Italia'} },
    { id:'NL', host:'www.amazon.nl', names:{de:'Niederlande',en:'Netherlands',es:'Países Bajos'} },
    { id:'PL', host:'www.amazon.pl', kindle:'US', names:{de:'Polen',en:'Poland',es:'Polonia'} },
    { id:'SE', host:'www.amazon.se', kindle:'US', names:{de:'Schweden',en:'Sweden',es:'Suecia'} },
    { id:'JP', host:'www.amazon.co.jp', names:{de:'Japan',en:'Japan',es:'Japón'} }
  ];
  const byId = Object.fromEntries(entries.map(e=>[e.id,e]));
  const l = {
    de:{label:'Bestellland / Amazon-Shop',hint:'Wähle die Buchsprache und den Amazon-Shop unabhängig von der Website-Sprache. Bestellbarkeit, Endpreis und Versand erfährst du bei Amazon. Bei Kindle ist die Region deines Amazon-Kontos maßgeblich.',view:'Bei {shop} ansehen',check:'Bei {shop} prüfen',kindle:'Kindle: {shop} prüfen',sample:'Leseprobe bei {shop}'},
    en:{label:'Delivery country / Amazon store',hint:'Choose your book language and Amazon store independently of the website language. Amazon shows availability, final prices and shipping. For Kindle, your Amazon account region determines your store.',view:'View on {shop}',check:'Check on {shop}',kindle:'Kindle: check {shop}',sample:'Read sample on {shop}'},
    es:{label:'País de entrega / tienda Amazon',hint:'Elige el idioma del libro y la tienda Amazon independientemente del idioma del sitio. Consulta disponibilidad, precio final y envío en Amazon. Para Kindle, la tienda depende de la región de tu cuenta de Amazon.',view:'Ver en {shop}',check:'Consultar en {shop}',kindle:'Kindle: consultar {shop}',sample:'Leer muestra en {shop}'}
  };
  const normalizeLang = x => ['de','en','es'].includes(String(x).toLowerCase()) ? String(x).toLowerCase() : 'de';
  const defaultMarket = lang => ({de:'DE',en:'US',es:'ES'}[normalizeLang(lang)]);
  const params = new URLSearchParams(window.location.search);
  let explicit = byId[String(params.get('market')||'').toUpperCase()]?.id || null;
  let activeLang = normalizeLang(params.get('lang'));
  let select, label, bookSelect, bookLabel, hint, observer, pending = false;
  let catalogLanguages = ['de','en','es'], rerenderCatalog = null;
  let bookExplicit = String(params.get('books')||'').toLowerCase() || null;
  const bookLabels = {
    de:{label:'Buchsprache',all:'Alle Buchsprachen',de:'Deutsch',en:'Englisch',es:'Spanisch',fr:'Französisch',nl:'Niederländisch',it:'Italienisch',pt:'Portugiesisch',sv:'Schwedisch',count:'Bücher',total:'insgesamt'},
    en:{label:'Book language',all:'All book languages',de:'German',en:'English',es:'Spanish',fr:'French',nl:'Dutch',it:'Italian',pt:'Portuguese',sv:'Swedish',count:'books',total:'total'},
    es:{label:'Idioma del libro',all:'Todos los idiomas',de:'Alemán',en:'Inglés',es:'Español',fr:'Francés',nl:'Neerlandés',it:'Italiano',pt:'Portugués',sv:'Sueco',count:'libros',total:'en total'}
  };
  function bookId(lang=activeLang){
    if(bookExplicit==='all'||catalogLanguages.includes(bookExplicit))return bookExplicit;
    return catalogLanguages.includes(normalizeLang(lang))?normalizeLang(lang):'all';
  }
  window.CBWCatalog={
    register(languages, rerender) {
      catalogLanguages=[...new Set(languages.map(x=>String(x).toLowerCase()).filter(x=>/^[a-z]{2}(?:-[a-z]{2})?$/.test(x)))];
      if(!['all',...catalogLanguages].includes(bookExplicit))bookExplicit=null;
      rerenderCatalog=rerender;
    },
    selected:bookId,
    count(n,lang) {
      const t=bookLabels[normalizeLang(lang)], b=bookId(lang);
      return n+' '+t.count+' · '+(b==='all'?t.total:(t[b]||b.toUpperCase()));
    }
  };
  function marketId(){ return explicit || defaultMarket(activeLang); }
  function shopName(host){ return host.replace(/^www\./,'').replace(/^amazon/,'Amazon'); }
  function format(t,shop){ return t.replace('{shop}',shop); }
  function updateUrl(){
    try {
      const current = new URL(window.location.href);
      current.searchParams.set('lang',activeLang);
      if(explicit)current.searchParams.set('market',explicit); else current.searchParams.delete('market');
      if(bookExplicit)current.searchParams.set('books',bookExplicit); else current.searchParams.delete('books');
      if(current.protocol==='http:' || current.protocol==='https:') history.replaceState(history.state,'',current.href);
    } catch {}
  }
  function route(asin, formatType, chosen){
    const market = byId[chosen];
    if(!market || !/^[A-Z0-9]{10}$/.test(asin)) return null;
    const dest = formatType==='ebook' && market.kindle ? byId[market.kindle] : market;
    return {href:'https://'+dest.host+'/dp/'+asin,shop:shopName(dest.host),kindleOther:dest.id!==market.id};
  }
  function renderOptions(){
    if(!select)return;
    const t=l[activeLang]; label.textContent=t.label; hint.textContent=t.hint;
    // Keep at most 13 shops listed in the supplied KDP paperback price screen.
    select.replaceChildren(...entries.map(e=>{
      const o=document.createElement('option'); o.value=e.id;
      o.textContent=e.names[activeLang]+' · '+shopName(e.host); return o;
    }));
    select.value=marketId();
    if(bookSelect){
      const bl=bookLabels[activeLang];bookLabel.textContent=bl.label;
      bookSelect.replaceChildren(...['all',...catalogLanguages].map(code=>{
        const option=document.createElement('option');option.value=code;
        option.textContent=bl[code]||code.toUpperCase();return option;
      }));
      bookSelect.value=bookId();
    }
  }
  function setBookLinks(){
    const t = l[activeLang], chosen=marketId();
    const grid=document.querySelector('#book-grid, #bookgrid');
    if(!grid)return;
    for(const a of grid.querySelectorAll('a[data-conversion="amazon"][data-book-id]')){
      if(!a.dataset.marketOriginal)a.dataset.marketOriginal=a.getAttribute('href')||'';
      const asin=a.dataset.bookId, type=a.dataset.marketFormat==='ebook'?'ebook':'print';
      const target=route(asin,type,chosen);
      if(!target)continue;
      let originalHost;
      try{originalHost=new URL(a.dataset.marketOriginal).hostname;}catch{}
      const targetHost=new URL(target.href).hostname;
      // All non-primary storefronts are framed as checks, not a guarantee of buyability.
      const text=target.kindleOther?t.kindle:(targetHost===originalHost?t.view:t.check);
      a.setAttribute('href',target.href);a.textContent=format(text,target.shop);
      a.dataset.market=chosen;
      if(type==='ebook'){
        const card=a.closest('article');
        const preview=card&&card.querySelector('a[data-conversion="preview"]');
        if(preview){preview.setAttribute('href',target.href);preview.textContent=format(t.sample,target.shop);}
      }
    }
    // Preserve explicit marketplace when switching between the two site book views.
    const mainWorld=document.getElementById('book-world-link');
    if(mainWorld){
      try{const u=new URL(mainWorld.href); if(explicit)u.searchParams.set('market',explicit);else u.searchParams.delete('market');if(bookExplicit)u.searchParams.set('books',bookExplicit);else u.searchParams.delete('books');mainWorld.href=u.href;}catch{}
    }
    // Do not touch the legal links, Amazon Buy URL ASIN, or unrelated routes.
  }
  function refresh(){
    const current=normalizeLang(document.documentElement.lang);
    if(activeLang!==current){activeLang=current;renderOptions();updateUrl();}
    setBookLinks();
  }
  function mount(){
    const box=document.getElementById('cbw-market-selector');
    if(!box)return;
    label=document.createElement('label');label.htmlFor='cbw-market-select';label.className='cbw-market-label';
    select=document.createElement('select');select.id='cbw-market-select';select.setAttribute('aria-describedby','cbw-market-hint');
    hint=document.createElement('p');hint.id='cbw-market-hint';hint.className='cbw-market-hint';
    bookLabel=document.createElement('label');bookLabel.htmlFor='cbw-book-language';bookLabel.className='cbw-market-label';
    bookSelect=document.createElement('select');bookSelect.id='cbw-book-language';bookSelect.setAttribute('aria-describedby','cbw-market-hint');
    const row=document.createElement('div');row.className='cbw-market-row';
    const bookField=document.createElement('div');bookField.className='cbw-market-field';bookField.append(bookLabel,bookSelect);
    const shopField=document.createElement('div');shopField.className='cbw-market-field';shopField.append(label,select);
    row.append(bookField,shopField);
    box.replaceChildren(row,hint);
    activeLang=normalizeLang(document.documentElement.lang);
    renderOptions();setBookLinks();
    select.addEventListener('change',()=>{explicit=byId[select.value]?.id||null;updateUrl();setBookLinks();});
    bookSelect.addEventListener('change',()=>{
      bookExplicit=['all',...catalogLanguages].includes(bookSelect.value)?bookSelect.value:null;
      updateUrl();if(rerenderCatalog)rerenderCatalog();setBookLinks();
    });
    // Existing templates render their cards when language changes. Observe only language
    // and direct grid replacement, not link text/attribute changes made by this module.
    observer=new MutationObserver(()=>{
      if(pending)return;pending=true;queueMicrotask(()=>{pending=false;refresh();});
    });
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    const grid=document.querySelector('#book-grid, #bookgrid');
    if(grid)observer.observe(grid,{childList:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
