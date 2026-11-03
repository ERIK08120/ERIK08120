(function(){
const D = window.DEPOT, P = D.pos;
const $ = s => document.querySelector(s);
const nf = (v,d=2)=>v.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}).replace('-','−');
const eur = (v,d=2)=>nf(v,d)+' €';
const sgn = v=>v>0?'+':v<0?'−':'';
const pct = (v,d=2)=>sgn(v)+nf(Math.abs(v),d)+' %';
const cls = v=>v>0.005?'up':v<-0.005?'down':'flat';
const esc = s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const tz = {timeZone:'Europe/Berlin'};
const fmtDT = iso=>{const d=new Date(iso);return d.toLocaleDateString('de-DE',{...tz,weekday:'short',day:'numeric',month:'short'})+', '+d.toLocaleTimeString('de-DE',{...tz,hour:'2-digit',minute:'2-digit'})+' Uhr'};
const fmtD = iso=>new Date(iso).toLocaleDateString('de-DE',{...tz,day:'numeric',month:'short',year:'numeric'});
const qty=(v)=>v.toLocaleString('de-DE',{maximumFractionDigits:6});
const SRC='<footer class="note" style="margin-top:34px">Quelle aller Kurse, Kursziele, EPS-Daten, Marktdaten, ETF-Kennzahlen und Termine: <a href="https://bigdata.com">Bigdata.com</a>. Keine Anlageberatung, keine Kauf- oder Verkaufsempfehlung. Kurse und Werte können von Trade Republic abweichen.</footer>';
const stamp = new Date(D.asOf).toLocaleString('de-DE',{...tz,day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})+' Uhr (MEZ)';
const cur = {USD:'$',GBP:'£'};
const COLORS=['#0a84ff','#30d158','#ff9f0a','#bf5af2','#ff453a','#64d2ff','#ffd60a','#ac8e68','#5e5ce6','#ff375f','#8e8e93','#32ade6','#a2845e','#66d4cf','#c7c7cc'];
let state={tab:'Übersicht',sort:'value'};
const TABS=['Übersicht','Positionen','Markt','Termine','Risiko'];

function tabs(){
  $('#tabs').innerHTML=TABS.map(t=>`<button aria-selected="${t===state.tab}" ${t===state.tab?'aria-current="page"':''} data-tab="${t}">${t}</button>`).join('');
}
function head(title){
  return `<h1>${title}</h1><div class="cap">Stand ${stamp}</div>`;
}

function movers(list){
  const max=Math.max(...list.map(p=>Math.abs(p.day)),1);
  return list.map(p=>{const w=Math.abs(p.day)/max*50;
    return `<div class="mv"><span class="t">${p.ticker}</span><div class="track"><div class="fillb ${p.day>=0?'up':'down'}" style="width:${w}%"></div></div><span class="p ${cls(p.day)}">${pct(p.day)}</span></div>`}).join('');
}

function donut(){
  const items=[...P].sort((a,b)=>b.value-a.value).map(p=>({n:p.name,v:p.value}));
  items.push({n:'Cash',v:D.cash});
  const tot=items.reduce((s,i)=>s+i.v,0);
  let a=-Math.PI/2,paths='';
  const R=80,r=52,c=100;
  items.forEach((it,i)=>{
    const f=it.v/tot,b=a+f*2*Math.PI,l=f>.5?1:0;
    const pt=(ang,rad)=>[c+rad*Math.cos(ang),c+rad*Math.sin(ang)].map(x=>x.toFixed(2)).join(' ');
    const g=.012; // kleine Lücke
    paths+=`<path d="M${pt(a+g,R)} A${R} ${R} 0 ${l} 1 ${pt(b-g,R)} L${pt(b-g,r)} A${r} ${r} 0 ${l} 0 ${pt(a+g,r)}Z" fill="${COLORS[i%COLORS.length]}"/>`;
    a=b;});
  const leg=items.map((it,i)=>`<div><i style="background:${COLORS[i%COLORS.length]}"></i>${esc(it.n)}<b>${nf(it.v/tot*100,1)} %</b></div>`).join('');
  return `<div class="donut-wrap"><svg viewBox="0 0 200 200" width="190" height="190" role="img" aria-label="Verteilung des Depots">${paths}<text x="100" y="97" text-anchor="middle" font-size="11" fill="var(--sub)">Gesamt</text><text x="100" y="115" text-anchor="middle" font-size="15" font-weight="700" fill="var(--text)">${nf(tot,0)} €</text></svg><div class="legend">${leg}</div></div>`;
}

function viewOverview(){
  const cmp=P.filter(p=>p.kind==='Aktie'&&p.id!=='SKHY').map(p=>({t:p.ticker,x:(p.value/p.tr0211-1)*100})).sort((a,b)=>Math.abs(b.x)-Math.abs(a.x)).slice(0,2).map(o=>`${o.t} ${pct(o.x,1)}`).join(', ');
  const sorted=[...P].sort((a,b)=>b.day-a.day);
  const byEur=[...P].sort((a,b)=>b.dayEur-a.dayEur);
  const best=byEur[0], worst=byEur[byEur.length-1];
  const upN=P.filter(p=>p.day>0).length;
  return head('Depot')+`
  <section class="hero">
    <div class="big">${eur(D.total)}</div>
    <div class="delta ${cls(D.dayEur)}">${sgn(D.dayEur)}${eur(Math.abs(D.dayEur))} · ${pct(D.dayPct)} <span class="cap" style="font-weight:400">heute</span></div>
  </section>
  <div class="grid" style="margin-top:18px">
    <div class="card"><div class="k">Stärkster Beitrag</div><div class="v ${cls(best.dayEur)}">${esc(best.ticker)}</div><div class="s">${sgn(best.dayEur)}${eur(Math.abs(best.dayEur))} · ${pct(best.day)}</div></div>
    <div class="card"><div class="k">Schwächster Beitrag</div><div class="v ${cls(worst.dayEur)}">${esc(worst.ticker)}</div><div class="s">${sgn(worst.dayEur)}${eur(Math.abs(worst.dayEur))} · ${pct(worst.day)}</div></div>
    <div class="card"><div class="k">Im Plus heute</div><div class="v">${upN} von ${P.length}</div><div class="s">Positionen ohne Cash</div></div>
    <div class="card"><div class="k">Cash</div><div class="v">${eur(D.cash)}</div><div class="s">${nf(D.cash/D.total*100,1)} % des Depots</div></div>
  </div>
  <h2>Veränderung heute</h2>
  <div class="card">${movers(sorted)}</div>
  <div class="note">Die Balken zeigen die Veränderung seit dem letzten Schlusskurs. Einen Kursverlauf über den Tag liefert die Datenquelle nicht, deshalb gibt es keine Intraday-Kurve.</div>
  <h2>Verteilung</h2>
  <div class="card">${donut()}</div>
  <div class="warn"><b>Werte sind Schätzungen.</b> Aktien und Bitcoin: Kurs × Stück ÷ EUR/USD (${nf(D.fx,4)}). SK Hynix und der ETF: Trade-Republic-Wert vom 02.11. mit der heutigen Tagesveränderung fortgeschrieben, weil Trade Republic andere Wertpapiere bzw. Börsen führt. Cash stammt aus der Vermögensübersicht. Vergleich mit dem 02.11.: ${eur(D.trTotal0211,0)} damals, ${eur(D.total,0)} heute, obwohl der Tag ${pct(D.dayPct)} bringt. Die Einzelwerte vom 02.11. weichen teils deutlich von den Kursen ab (${cmp}). Ein sauberer Vergleich ist deshalb nicht möglich.</div>`;
}

function rowHTML(p){
  return `<button class="row" data-id="${p.id}">
    <div><div class="n">${esc(p.name)}</div><div class="m">${qty(p.shares)} ${p.kind==='Krypto'?'BTC':'Stk.'} · ${nf(p.weight,1)} % Gewicht</div></div>
    <div class="r">${eur(p.value)}<small class="${cls(p.day)}">${pct(p.day)} · ${sgn(p.dayEur)}${eur(Math.abs(p.dayEur))}</small></div></button>`;
}
function viewPositions(){
  const s=state.sort;
  const list=[...P].sort((a,b)=> s==='value'?b.value-a.value : s==='day'?b.day-a.day : s==='eur'?b.dayEur-a.dayEur : a.name.localeCompare(b.name,'de'));
  const seg=[['value','Wert'],['day','Tag %'],['eur','Tag €'],['name','Name']].map(([k,l])=>`<button aria-pressed="${s===k}" data-sort="${k}">${l}</button>`).join('');
  return head('Positionen')+`<div class="seg" role="group" aria-label="Sortierung">${seg}</div>
  <div class="list">${list.map(rowHTML).join('')}
    <div class="row static"><div><div class="n">Cash</div><div class="m">${nf(D.cash/D.total*100,1)} % Gewicht</div></div><div class="r">${eur(D.cash)}</div></div>
  </div>
  <div class="note">Tippe auf eine Position für Kursziel, Quartalszahlen, Stimmung und nächsten Termin. SK Hynix, VWRP und Bitcoin: Wert über die Prozentveränderung bzw. den Krypto-Kurs fortgeschrieben.</div>`;
}

function viewMarket(){
  const M=D.market;
  const idx=M.indices.map(([n,v,d,w])=>`<tr><td>${n}</td><td>${nf(v,v<100?2:0)}</td><td class="${cls(d)}">${pct(d)}</td><td class="${cls(w)}">${pct(w)}</td></tr>`).join('');
  const oth=M.other.map(([n,v,d,c])=>`<tr><td>${n}</td><td>${nf(v,v<10?4:2)} ${c}</td><td class="${cls(d)}">${pct(d)}</td></tr>`).join('');
  const yl=M.yields.map(([n,v])=>`<tr><td>${n}</td><td>${nf(v)} %</td></tr>`).join('');
  const sec=[...M.sectors].sort((a,b)=>b[1]-a[1]).map(([n,v])=>`<div class="mv"><span class="t" style="width:auto;font-weight:500">${n}</span><div class="track"><div class="fillb ${v>=0?'up':'down'}" style="width:${Math.abs(v)/1.6*50}%"></div></div><span class="p ${cls(v)}">${pct(v)}</span></div>`).join('');
  return head('Markt')+`
  <h2>Indizes</h2><div class="card"><table><tr><th>Index</th><th>Stand</th><th>Heute</th><th>5 Tage</th></tr>${idx}</table></div>
  <h2>Rohstoffe, Krypto, Währung</h2><div class="card"><table><tr><th></th><th>Kurs</th><th>Heute</th></tr>${oth}</table></div>
  <h2>US-Renditen</h2><div class="card"><table><tr><th>Laufzeit</th><th>Rendite (Stand 02.11.)</th></tr>${yl}</table></div>
  <h2>US-Sektoren heute</h2><div class="card">${sec}</div>
  <div class="note">Kurse mit Stand ${stamp}. EUR/USD: die Quelle zeigt gerundet ${nf(M.fxDerivation.shown)}, genauer Wert ${nf(D.fx,4)} aus EUR/JPY (${nf(M.fxDerivation.eurjpy)}) ÷ USD/JPY (${nf(M.fxDerivation.usdjpy)}). Renditen: Stand 02.11. Märkte, Sektoren, Rohstoffe und ETF-Kennzahlen: Bigdata.com, Stand wie oben.</div>`;
}

function viewDates(){
  const ev=P.filter(p=>p.next).sort((a,b)=>a.next.localeCompare(b.next));
  const now=new Date(D.asOf);
  const dd=iso=>Math.ceil((new Date(iso)-now)/864e5);
  const rows=ev.map(p=>`<button class="row" data-id="${p.id}"><div><div class="n">${esc(p.name)}</div><div class="m">${fmtDT(p.next)}</div></div><div class="r">in ${dd(p.next)} ${dd(p.next)===1?'Tag':'Tagen'}<small class="flat">zuletzt gemeldet ${fmtD(p.epsDate)}</small></div></button>`).join('');
  const noDate=P.filter(p=>!p.next&&p.kind==='Aktie').map(p=>p.name).join(', ');
  const rep=[...P].filter(p=>p.epsDate).sort((a,b)=>b.epsDate.localeCompare(a.epsDate)).map(p=>{const s=(p.eps-p.epsEst)/Math.abs(p.epsEst)*100;
    return `<tr><td>${p.ticker}</td><td>${fmtD(p.epsDate)}</td><td>${nf(p.eps)} $</td><td>${nf(p.epsEst)} $</td><td class="${cls(s)}">${pct(s,1)}</td></tr>`}).join('');
  return head('Termine')+`<h2>Nächste Quartalszahlen</h2><div class="list">${rows}</div>
  <div class="note">Zeiten in deutscher Zeit. Ohne Termin im Kalender: ${noDate}.</div>
  <h2>Zuletzt gemeldet</h2><div class="card"><table><tr><th>Wert</th><th>Datum</th><th>EPS</th><th>Konsens</th><th>Abw.</th></tr>${rep}</table></div>
  <div class="note">Große Abweichungen (Vistra −52\u202f%, Rocket Lab −37\u202f%, SK Hynix −35\u202f%, Alphabet −30\u202f%, Vista Energy −23\u202f%) stammen ungeprüft aus der Datenquelle. SK Hynix und Vista Energy sind im Bericht vom 02.11. schon als unplausibel eingestuft. Bei Rocket Lab liegt das EPS nahe null, die Prozentzahl sagt wenig.</div>`;
}

function viewRisk(){
  const stocks=P.filter(p=>p.kind==='Aktie').sort((a,b)=>b.weight-a.weight);
  const cl=P.filter(p=>p.cluster), clw=cl.reduce((s,p)=>s+p.weight,0);
  const btc=P.find(p=>p.id==='BTC'), etf=P.find(p=>p.id==='VWRP');
  const usdStocks=P.filter(p=>p.kind==='Aktie'&&p.cur==='USD').reduce((s,p)=>s+p.weight,0);
  const etfUS=etf.weight*D.etf.usShare/100, usd=usdStocks+etfUS+btc.weight;
  const E=D.etf, ovlPct=E.overlap.reduce((s,o)=>s+o[1],0), ovl=etf.value*ovlPct/100;
  const ex=P.find(p=>p.id==='PANW'), clwNo=clw-ex.weight;
  const w=stocks.map(p=>`<div class="mv"><span class="t">${p.ticker}</span><div class="track" style="background:var(--fill)"><div class="fillb" style="left:0;width:${Math.min(p.weight/10*100,100)}%;background:${p.weight>=10?'#ff9f0a':'var(--blue)'}"></div></div><span class="p">${nf(p.weight,1)}\u202f%</span></div>`).join('');
  const top=[...E.top].sort((a,b)=>b[1]-a[1]).map(([n,v])=>`<tr><td>${n}</td><td>${nf(v)}\u202f%</td></tr>`).join('');
  return head('Risiko')+`
  <div class="grid" style="margin-top:14px">
    <div class="card"><div class="k">KI/Halbleiter/Strom-Klumpen</div><div class="v">${nf(clw,1)}\u202f%</div><div class="s">Meta, Alphabet, Broadcom, SK Hynix, Micron, Constellation, Vistra, Palo Alto. Ohne Palo Alto (Cybersecurity, Zuordnung diskutabel): ${nf(clwNo,1)}\u202f%</div></div>
    <div class="card"><div class="k">Bitcoin</div><div class="v">${nf(btc.weight,1)}\u202f%</div><div class="s">${eur(btc.value,0)}, in USD bewertet</div></div>
    <div class="card"><div class="k">All-World-ETF</div><div class="v">${nf(etf.weight,1)}\u202f%</div><div class="s">Fondsanteile: ${nf(D.etf.usShare,1)}\u202f% USA, ${nf(D.etf.techShare,1)}\u202f% Technologie</div></div>
    <div class="card"><div class="k">USD-Abhängigkeit (grob)</div><div class="v">${nf(usd,0)}\u202f%</div><div class="s">${nf(usdStocks,1)}\u202f% in USD notierte Aktien + ${nf(btc.weight,1)}\u202f% Bitcoin + ${nf(etfUS,1)}\u202f% US-Anteil des ETF (${nf(D.etf.usShare,1)}\u202f% von ${nf(etf.weight,1)}\u202f%). Andere ETF-Währungen und Firmen mit Auslandsumsatz sind nicht eingerechnet.</div></div>
  </div>
  <h2>Einzelaktien gegen 10-%-Marke</h2>
  <div class="card">${w}</div>
  <div class="note">Voller Balken = 10\u202f% Depotgewicht, eine selbst gesetzte Orientierungsmarke, reine Beobachtung. ${stocks.some(p=>p.weight>=10)?'Mindestens eine Einzelaktie liegt darüber.':'Keine Einzelaktie liegt darüber'}, ${stocks[0].ticker} ist mit ${nf(stocks[0].weight,1)}\u202f% die größte. ETF (${nf(etf.weight,1)}\u202f%) und Bitcoin (${nf(btc.weight,1)}\u202f%) sind keine Einzelaktien und liegen über 10\u202f%.</div>
  <h2>Überschneidung mit dem ETF</h2>
  <div class="card"><table><tr><th>Top-Werte im All-World</th><th>Gewicht im Fonds</th></tr>${top}</table></div>
  <div class="note">Alphabet erscheint im Fonds mit zwei Aktienklassen, hier zusammengefasst. Alphabet, Broadcom, Meta und Micron machen zusammen ${nf(ovlPct,1)}\u202f% des Fonds aus, das sind über deinen ETF-Anteil rund ${eur(ovl,0)}, zusätzlich zu deinen Einzelpositionen. Top-10 des Fonds: ${nf(E.top10)}\u202f%, TER ${nf(E.ter)}\u202f%, YTD ${pct(E.ytd)}, 1 Monat ${pct(E.m1)}, RSI ${nf(E.rsi,0)} (Londoner Notierung).</div>`;
}

function sheet(id){
  const p=P.find(x=>x.id===id); if(!p) return;
  let extra='';
  if(p.kind==='Aktie'){
    const lo=p.tlow,hi=p.thigh,span=hi-lo;
    const pos=Math.max(0,Math.min(100,(p.price-lo)/span*100)), tg=Math.max(0,Math.min(100,(p.target-lo)/span*100));
    const up=(p.target/p.price-1)*100, s=(p.eps-p.epsEst)/Math.abs(p.epsEst)*100;
    const note=D.notes[id];
    extra=`
    <div class="card" style="margin-top:16px"><div class="k cap">Analystenkursziel (Spanne ${nf(lo,0)}–${nf(hi,0)} $)</div>
      <div class="range"><em style="left:${tg}%" title="Konsens"></em><span style="left:${pos}%"></span></div>
      <div class="cap" style="display:flex;justify-content:space-between"><span>niedrigstes ${nf(lo,0)} $</span><span>höchstes ${nf(hi,0)} $</span></div><div class="cap" style="margin-top:6px">Konsens ${nf(p.target,0)} $ (${pct(up,0)} zum Kurs), Strich = Konsens, Punkt = aktueller Kurs</div></div>
    <div class="card" style="margin-top:12px">
      <div class="kv" style="border:0"><span>Letztes EPS (${p.epsPeriod})</span><span>${nf(p.eps)} $</span></div>
      <div class="kv"><span>Konsens</span><span>${nf(p.epsEst)} $</span></div>
      <div class="kv"><span>Abweichung</span><span class="${cls(s)}">${pct(s,1)}</span></div>
      <div class="kv"><span>Gemeldet</span><span>${fmtD(p.epsDate)}</span></div>
      <div class="kv"><span>Nächste Zahlen</span><span>${p.next?fmtDT(p.next):'kein Termin bekannt'}</span></div>
      <div class="kv"><span>Marktkapitalisierung</span><span>${nf(p.mcap/1e9,1)} Mrd. $</span></div>
      <div class="kv"><span>News-Stimmung</span><span>${sgn(p.sent)}${nf(Math.abs(p.sent))} · ${({up:'steigend',down:'fallend',neutral:'neutral'})[p.sentDir]}</span></div>
    </div>
    ${note?`<div class="note"><b>Einordnung:</b> ${esc(note.t)}${note.src.length?'<br>Quellen: '+note.src.map(([l,u])=>`<a href="${u}" target="_blank" rel="noopener">${esc(l)}</a>`).join(' · '):''}</div>`:''}
    ${note?'':'<div class="note"><b>Einordnung:</b> Ursache der Tagesbewegung nicht untersucht.</div>'}
    <div class="note">Kursziele, EPS-Konsens und Stimmung sind Daten Dritter (<a href="https://bigdata.com">Bigdata.com</a>), keine Empfehlung. Stimmung: Score von −1 bis +1, die Richtung (steigend, fallend, neutral) kommt von der Quelle.</div>`;
  } else if(p.kind==='ETF'){
    extra=`<div class="note">Der Kurs ist die Londoner Notierung in Pfund. Trade Republic führt eine andere Börse. Der EUR-Wert ist der Trade-Republic-Wert vom 02.11., fortgeschrieben mit der Tagesveränderung (${pct(D.etf.day)}).</div>`;
  } else {
    extra=`<div class="note">Kurs in US-Dollar, umgerechnet mit EUR/USD ${nf(D.fx,4)}.</div>`;
  }
  $('#sheet-body').innerHTML=`<div class="cap">${esc(p.ticker)} · ${p.kind}</div><h3 id="sheet-title">${esc(p.name)}</h3>
  <div class="big" style="font-size:40px;margin-top:10px">${eur(p.value)}</div>
  <div class="delta ${cls(p.day)}">${pct(p.day)} · ${sgn(p.dayEur)}${eur(Math.abs(p.dayEur))}</div>
  <div class="cap" style="margin-top:4px">${p.id==='SKHY'?'US-Kurs SKHY':p.id==='VWRP'?'Kurs London':'Kurs'} ${nf(p.price,2)} ${cur[p.cur]} · ${qty(p.shares)} Stück · ${nf(p.weight,1)} % Gewicht</div>${extra}`;
  lastFocus=document.activeElement;$('#sheet').hidden=false; document.body.style.overflow='hidden';$('.sheet-x').focus();
}
let lastFocus=null;
function closeSheet(){$('#sheet').hidden=true;document.body.style.overflow='';if(lastFocus&&lastFocus.focus)lastFocus.focus()}

function render(){
  tabs();
  const v={Übersicht:viewOverview,Positionen:viewPositions,Markt:viewMarket,Termine:viewDates,Risiko:viewRisk}[state.tab];
  $('#app').innerHTML=v()+SRC;document.title='Depot · '+state.tab;
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-tab],[data-sort],[data-id],[data-close]'); if(!t) return;
  if(t.dataset.tab){state.tab=t.dataset.tab;render();window.scrollTo(0,0);try{location.hash=state.tab}catch(_){}}
  else if(t.dataset.sort){state.sort=t.dataset.sort;render()}
  else if(t.dataset.id){sheet(t.dataset.id)}
  else closeSheet();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
const h=decodeURIComponent(location.hash.slice(1)); if(TABS.includes(h)) state.tab=h;
render();
})();
