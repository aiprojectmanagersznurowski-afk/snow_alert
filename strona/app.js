{
const H=document.documentElement,L=H.lang==='en'?'en':'pl',BASE=H.dataset.baza||'',LOC=L==='en'?'en-GB':'pl-PL';
const plu=(k,a,b,c)=>k===1?a:(k%10>1&&k%10<5&&(k%100<12||k%100>14)?b:c),cap=s=>s[0].toUpperCase()+s.slice(1);
const n=x=>L==='en'?String(x):String(x).replace('.',',');
const T={
pl:{KR:{PL:'Polska',CZ:'Czechy',SK:'Słowacja',AT:'Austria'},
hit:(d,k)=>`${d}: ${k} ${plu(k,'ośrodek','ośrodki','ośrodków')} z kompletem warunków`,hitS:(d,k)=>`${d}: ${k} ${plu(k,'ośrodek','ośrodki','ośrodków')} ze świeżym śniegiem`,none:d=>`${d}: brak ośrodków z kompletem warunków`,
noS:d=>`${d}: brak ośrodków ze świeżym śniegiem`,sw:(s,h)=>` (min. ${s} cm w ${h} h)`,resS:'ze śniegiem',res:'ośr.',cnt:(a,b)=>`${a} z ${b} ośrodków w bazie`,
c:{lifts:'Wyciągi',runs:'Trasy',elev:'Wysokość',fc:'Prognoza',way:'Odległość'},
lift:[k=>`${k} gondola/kolej`,k=>`${k} krzesło`,k=>`${k} orczyk`,k=>`${k} taśma/lina`],
long:k=>`najdłuższa ${k} km`,nodata:'brak danych',ok:'Warunki spełnione',
snow:(s,t)=>`${s} cm śniegu, maks. ${t} °C`,eve:(w,o)=>`wieczorem: porywy ${w} km/h, opad ${o} mm`,sky:(c,o)=>`chmury ${c}%, opad w dzień ${o} mm`,dayw:(c,w,o)=>`chmury ${c}%, porywy ${w} km/h, opad w dzień ${o} mm`,
run:(k,o)=>(o?'co najmniej ':'')+`${k} ${k===1?'dzień':'dni'} jazdy z rzędu`,runx:'Dni jazdy z rzędu: ',runt:'pierwszy dzień spełnia wszystkie warunki, a kolejne spełniają te same progi mrozu, chmur, wiatru i opadów w ciągu dnia. Nowy śnieg nie jest już wymagany. Prognoza sięga 7 dni i im dalszy dzień, tym jest mniej pewna.',
gm:'Trasa w Google Maps',mb:'Prognoza',mba:'Prognoza Meteoblue: ',
lead:t=>`Czerwone punkty mają świeży śnieg, mróz i dobrą pogodę naraz. Sprawdzono ${t}.`,
past:'Ten termin już minął. Niżej jest aktualna prognoza.',today:'Ten link dotyczy dzisiejszego dnia. Prognoza na stronie zaczyna się od jutra.',gone:'Według najnowszej prognozy ten ośrodek nie spełnia wszystkich warunków.',noc:'nocna jazda',
best:noc=>`Najpierw ośrodki z kompletem warunków ${noc?'na nocną jazdę ':''}w wybranym dniu, potem te, które spełniają ich najwięcej. Przy remisie wygrywa więcej świeżego śniegu.`,near:m=>`Od najbliższych, w linii prostej. Start: ${m}.`,here:'Twoja lokalizacja',od:m=>m?`od: ${m}`:'od Ciebie',pokaz:'Pokaż odległość',pokazA:'Pokaż odległość od mojej lokalizacji: ',
locw:'Ustalam Twoją lokalizację…',locbad:'Nie udało się odczytać lokalizacji. Wybierz miasto w polu „Wyjazd z”.',locno:'Wybierz miasto lub swoją lokalizację w polu „Wyjazd z”, żeby posortować po odległości.',share:'Udostępnij',shareA:'Udostępnij: ',det:'Szczegóły ośrodka',
rules:(c,a,b)=>[['Świeży śnieg',`co najmniej ${c.min_swiezy_snieg_cm} cm w ciągu ${c.okno_sniegu_h} godzin przed ${a}:00`,'Suma z prognozy opadów. 1 mm opadu na mrozie liczymy jako 1 cm śniegu, a powyżej 1,5 °C jako deszcz.'],
['Mróz',`poniżej ${c.max_temperatura_c} °C przez cały czas od ${a}:00 do ${b}:00`,'Liczy się najcieplejsza godzina, w połowie wysokości ośrodka. Na dole może być cieplej, na górze zimniej.'],
['Chmury',`średnio najwyżej ${c.max_zachmurzenie_proc}% nieba od ${a}:00 do ${b}:00`,'Wliczają się wszystkie chmury, także wysokie i cienkie.'],
['Wiatr',`porywy do ${c.max_poryw_kmh} km/h od ${a}:00 do ${b}:00`,'Liczy się najsilniejszy poryw. Przy mocnym wietrze wyciągi mogą stawać.'],
['Opady w ciągu dnia',`najwyżej ${n(c.max_opad_w_dzien_mm)} mm od ${a}:00 do ${b}:00`,'Suma śniegu i deszczu w przeliczeniu na wodę, żeby w czasie jazdy prawie nie padało.']],
night:['Nocna jazda: ',(a,b)=>`te same progi śniegu, mrozu, wiatru i opadów, ale od ${a}:00 do ${b}:00. Chmury nie mają znaczenia. Liczą się tylko stoki oznaczone na mapie jako oświetlone.`],
src:(m,s)=>`Prognoza: model ECMWF, siatka około 9 km, obliczenia z ${m}. Ostatnie sprawdzenie: ${s}.`,
err:'Nie udało się wczytać danych. Odśwież stronę.'},
en:{KR:{PL:'Poland',CZ:'Czechia',SK:'Slovakia',AT:'Austria'},
hit:(d,k)=>`${d}: ${k} ${k===1?'resort':'resorts'} with every condition met`,hitS:(d,k)=>`${d}: ${k} ${k===1?'resort':'resorts'} with fresh snow`,none:d=>`${d}: no resort meets every condition`,
noS:d=>`${d}: no resort with fresh snow`,sw:(s,h)=>` (${s} cm or more in ${h} h)`,resS:'with snow',res:'resorts',cnt:(a,b)=>`${a} of ${b} resorts in the database`,
c:{lifts:'Lifts',runs:'Runs',elev:'Elevation',fc:'Forecast',way:'Distance'},
lift:[k=>`${k} gondola/cable car`,k=>`${k} chairlift`,k=>`${k} drag lift`,k=>`${k} carpet/rope tow`],
long:k=>`longest ${k} km`,nodata:'no data',ok:'Conditions met',
snow:(s,t)=>`${s} cm of snow, max. ${t} °C`,eve:(w,o)=>`evening: gusts ${w} km/h, precipitation ${o} mm`,sky:(c,o)=>`cloud ${c}%, daytime precipitation ${o} mm`,dayw:(c,w,o)=>`cloud ${c}%, gusts ${w} km/h, daytime precipitation ${o} mm`,
run:(k,o)=>(o?'at least ':'')+`${k} ski ${k===1?'day':'days'} in a row`,runx:'Ski days in a row: ',runt:'the first day meets every condition, and the following days stay within the same limits for frost, cloud, wind and daytime precipitation. New snow is no longer required. The forecast covers 7 days and gets less certain further ahead.',
gm:'Route in Google Maps',mb:'Forecast',mba:'Meteoblue forecast: ',
lead:t=>`Red dots have fresh snow, frost and good weather all at once. Checked ${t}.`,
past:'This date has passed. The current forecast is below.',today:'This link is for today. The forecast on this site starts tomorrow.',gone:'In the latest forecast this resort does not meet every condition.',noc:'night skiing',
best:noc=>`Resorts that meet every ${noc?'night skiing ':''}condition on the selected day come first, then those that meet the most. Ties go to the one with more fresh snow.`,near:m=>`Nearest first, in a straight line. Start: ${m}.`,here:'your location',od:m=>m?`from ${m}`:'from you',pokaz:'Show distance',pokazA:'Show distance from my location: ',
locw:'Finding your location…',locbad:'Your location could not be read. Choose a city under “Starting from”.',locno:'Choose a city or your location under “Starting from” to sort by distance.',share:'Share',shareA:'Share: ',det:'Resort details',
rules:(c,a,b)=>[['Fresh snow',`at least ${c.min_swiezy_snieg_cm} cm in the ${c.okno_sniegu_h} hours before ${a}:00`,'Added up from the precipitation forecast. In frost, 1 mm counts as 1 cm of snow. Above 1.5 °C it counts as rain.'],
['Frost',`below ${c.max_temperatura_c} °C the whole time from ${a}:00 to ${b}:00`,'The warmest hour counts, halfway up the resort. It can be warmer at the bottom and colder at the top.'],
['Cloud',`average cover of ${c.max_zachmurzenie_proc}% or less from ${a}:00 to ${b}:00`,'All clouds count, including high, thin ones.'],
['Wind',`gusts up to ${c.max_poryw_kmh} km/h from ${a}:00 to ${b}:00`,'The strongest gust counts. Lifts may stop in strong wind.'],
['Daytime precipitation',`${n(c.max_opad_w_dzien_mm)} mm or less from ${a}:00 to ${b}:00`,'Snow and rain together, measured as water, so that it stays almost dry while you ski.']],
night:['Night skiing: ',(a,b)=>`the same limits for snow, frost, wind and precipitation, but from ${a}:00 to ${b}:00. Cloud does not matter. Only slopes marked as lit on the map count.`],
src:(m,s)=>`Forecast: ECMWF model, grid of about 9 km, run from ${m}. Last checked: ${s}.`,
err:'The data could not be loaded. Please refresh the page.'}}[L];
const $=i=>document.getElementById(i),NS='http://www.w3.org/2000/svg',KR=T.KR,QS=new URLSearchParams(location.search);
let M={},R=[],P,G,day=0,lim=40,fo=null,pos=null,info='';
const rad=Math.PI/180,start=()=>$('st').value==='@'?pos:M[$('st').value],km=r=>{const m=start();if(!m)return null;const a=Math.sin((r.lat-m[0])*rad/2)**2+Math.cos(m[0]*rad)*Math.cos(r.lat*rad)*Math.sin((r.lon-m[1])*rad/2)**2;return Math.round(12742*Math.asin(Math.sqrt(a)))};
const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e},
sv=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e},
dt=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)},
fd=(s,o)=>dt(s).toLocaleDateString(LOC,o),
nowa=a=>{a.target='_blank';a.rel='noopener'},
safe=u=>/^https?:\/\//.test(u)?u:null,
mbl=u=>L==='en'?u.replace('/pl/pogoda/tydzie%C5%84/','/en/weather/week/'):u;
const pass=r=>{const q=$('q').value.trim().toLowerCase();return(!q||(r.name+' '+r.town+' '+r.region).toLowerCase().includes(q))&&(!$('kr').value||r.country===$('kr').value)&&(!night()||r.lit_runs>0)&&r.longest_run_km>=+$('dl').value&&(!+$('od').value||km(r)===null||km(r)<=+$('od').value)&&(!$('kz').checked||r.gondolas+r.chairs>0)};
const night=()=>$('noc').checked,
// Dni jazdy z rzędu od dnia i; ta sama reguła co seria() w neon/logika.ts
run=(r,i)=>{if(!r.f?.[i]?.[5])return 0;let j=i+1;while(j<r.f.length&&(r.f[j]?.[5]||r.f[j]?.[11]))j++;return j-i},
okd=(r,i)=>night()?r.f?.[i]?.[10]:run(r,i)>=+$('mi').value&&run(r,i),hit=r=>okd(r,day),
// Sam próg świeżego śniegu, bez mrozu i pogody. Przy włączonym filtrze liczą go też nagłówek i przyciski dni.
swiezy=(r,i)=>r.f?.[i]?.[night()?6:0]>=P.progi.min_swiezy_snieg_cm,samSnieg=()=>$('sw').checked&&!$('ok').checked,cel=(r,i)=>samSnieg()?swiezy(r,i):okd(r,i);
// Udostępnić można każdy ośrodek i dzień z bieżącej prognozy. ok: spełnia wszystkie warunki, niezależnie od filtrów na stronie.
const alert=(r,i,noc)=>{const f=r?.f?.[i];if(!f)return null;const ok=!!(noc?f[10]:f[5]),u=noc?0:run(r,i);
return{r,noc,ok,pogoda:noc?'':T.sky(f[2],n(f[4])),dzien:P.dni[i],data:fd(P.dni[i],{weekday:'long',day:'numeric',month:'long'})+(noc?` (${T.noc})`:''),snieg:f[noc?6:0],temp:n(f[noc?7:1]),poryw:f[noc?8:3],seria:u>1?T.run(u,i+u===r.f.length):'',R,G,sprawdzono:P.sprawdzono}},
udo=a=>{const b=el('button',T.share,'udo');b.type='button';b.setAttribute('aria-label',T.shareA+a.r.name);b.addEventListener('click',()=>SNOW.udostepnij(a));return b};
if(window.SNOW)SNOW.alert=(id,d,noc)=>P?alert(R.find(r=>r.id===id),P.dni.indexOf(d),noc):null;
// Ramka u góry dla osoby, która weszła z linku w SMS-ie lub z udostępnionego alertu
function ramka(d,i){const noc=night(),a=alert(fo,i,noc),b=$('alert'),dzis=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Warsaw'}),k=[el('h2',fo.name),el('p',fd(d,{weekday:'long',day:'numeric',month:'long'})+(noc?` (${T.noc})`:''),'kiedy')];
if(a){k.push(a.ok?el('span',T.ok,'ok'):el('p',T.gone),el('p',T.snow(a.snieg,a.temp)));const f=fo.f[i];k.push(el('p',noc?T.eve(f[8],n(f[9])):T.dayw(f[2],f[3],n(f[4]))));if(a.seria)k.push(el('p',cap(a.seria),'run'))}else k.push(el('p',i>=0?T.nodata:d===dzis?T.today:T.past));
const g=el('a',T.det);g.href='#tb';const w=el('div',null,'act');if(a)w.append(udo(a));w.append(g);b.replaceChildren(...k,w);b.hidden=false}
function map(list){const s=$('map'),W=s.clientWidth||600,k=Math.cos(51.2*rad),x0=9.4,x1=24.2,y0=46.3,y1=54.9,z=W/((x1-x0)*k),h0=(y1-y0)*z,X=l=>(l-x0)*k*z,Y=l=>(y1-l)*z;
s.setAttribute('viewBox',`0 0 ${W} ${h0}`);s.replaceChildren();
for(const c in G)s.append(sv('path',{class:'c',d:'M'+G[c].map(p=>X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join('L')+'Z'}));
for(const[c,a,b]of[['PL',19.3,52.3],['CZ',15.3,49.75],['SK',19.6,48.35],['AT',14.6,47.75]]){const t=sv('text',{x:X(a),y:Y(b),'text-anchor':'middle'});t.textContent=KR[c];s.append(t)}
for(const h of[0,1])for(const r of list)if(!!hit(r)==!!h){const e=sv('circle',{class:h?'h':'d',cx:X(r.lon),cy:Y(r.lat),r:h?(r.gondolas+r.chairs?6:4):2.2});const t=sv('title',{});t.textContent=r.name;e.append(t);if(h)e.addEventListener('click',()=>{$('q').value=r.name;draw()});s.append(e)}
if(fo)s.append(sv('circle',{cx:X(fo.lon),cy:Y(fo.lat),r:12,fill:'none',stroke:'#ffd23c','stroke-width':4}))}
// Zapamiętujemy miasto albo sam wybór „Moja lokalizacja” (@), nigdy położenie
const zapamietaj=v=>{try{localStorage.setItem('start',v)}catch{}};
// Położenie zostaje w przeglądarce: nie zapisujemy go ani nie wysyłamy. Miasto wybrane w trakcie ustalania ma pierwszeństwo.
function lokalizacja(zListy){const wolne=()=>!$('st').value||$('st').value==='@',zle=e=>{if(!wolne())return;$('st').value='';info=T.locbad;if(e?.code===1)zapamietaj('');draw();if(zListy===true)$('st').focus()};info=T.locw;if(!navigator.geolocation)return zle();
navigator.geolocation.getCurrentPosition(p=>{if(!wolne())return;pos=[p.coords.latitude,p.coords.longitude];$('st').value='@';info='';zapamietaj('@');draw()},zle,{timeout:15000,maximumAge:6e5})}
// Ile progów spełnia ośrodek w wybranym dniu (w nocy bez chmur), a potem ile ma świeżego śniegu
const ocena=r=>{const f=r.f?.[day],c=P.progi;if(!f)return[-1,0];const[s,t,w,o]=night()?f.slice(6,10):[f[0],f[1],f[3],f[4]];
return[(s>=c.min_swiezy_snieg_cm)+(t<c.max_temperatura_c)+(w<=c.max_poryw_kmh)+(o<=c.max_opad_w_dzien_mm)+(!night()&&f[2]<=c.max_zachmurzenie_proc),s]},
duze=(a,b)=>(b.gondolas+b.chairs>0)-(a.gondolas+a.chairs>0)||b.pistes_km-a.pistes_km,spelnia=(a,b)=>!!hit(b)-!!hit(a),
SORT={duze:(a,b)=>(hit(b)||0)-(hit(a)||0)||duze(a,b),
warunki:(a,b)=>{const x=ocena(a),y=ocena(b);return spelnia(a,b)||y[0]-x[0]||y[1]-x[1]||run(b,day)-run(a,day)||duze(a,b)},
blisko:(a,b)=>start()?km(a)-km(b)||spelnia(a,b)||duze(a,b):SORT.duze(a,b)};
function draw(){const A=R.filter(pass),Q=A.filter(r=>cel(r,day)),S=$('sw').checked?A.filter(r=>swiezy(r,day)):A,d=P.dni[day];
$('h').textContent=Q.length?(samSnieg()?T.hitS:T.hit)(cap(fd(d,{weekday:'long'})),Q.length):(samSnieg()?T.noS:T.none)(fd(d,{day:'numeric',month:'long'}));
[...$('days').children].forEach((b,i)=>{b.setAttribute('aria-pressed',i===day);b.lastChild.textContent=A.filter(r=>cel(r,i)).length+' '+(samSnieg()?T.resS:T.res)});
map(S);const V=($('ok').checked?Q:S).slice().sort((a,b)=>(b===fo)-(a===fo)||SORT[$('so').value](a,b));
const so=$('so').value,st=$('st');$('sinfo').textContent=info||(so==='warunki'?T.best(night()):so==='blisko'?start()?T.near(st.value==='@'?T.here:st.selectedOptions[0].textContent):T.locno:'');
$('cnt').textContent=T.cnt(V.length,R.length);
$('tb').replaceChildren(...V.slice(0,lim).map(r=>{const tr=el('tr',null,r===fo?'fo':''),td=(l,...x)=>{const c=el('td');c.dataset.l=l;const w=el('div');w.append(...x);c.append(w);tr.append(c)};
const w=safe(r.website);let nm=el('b',r.name);if(w){const a=el('a');a.href=w;a.append(nm);nm=a}
const al=alert(r,day,night());td('',nm,el('small',[r.town,r.region,KR[r.country]].filter(Boolean).join(', ')),...(al?[udo(al)]:[]));
td(T.c.lifts,[r.gondolas,r.chairs,r.drags,r.other_lifts].map((k,i)=>k&&T.lift[i](k)).filter(Boolean).join(', '));
td(T.c.runs,r.pistes_km?n(r.pistes_km)+' km':T.nodata,el('small',r.longest_run_km?T.long(n(r.longest_run_km)):''));
td(T.c.elev,r.elev_bottom+'–'+r.elev_top+' m');
const f=r.f&&r.f[day],u=run(r,day),k=hit(r)?[el('span',T.ok,'ok')]:[];if(!night()&&u)k.push(el('div',T.run(u,day+u===r.f.length),'run'));
if(!f)td(T.c.fc,T.nodata);else if(night())td(T.c.fc,...k,el('div',T.snow(f[6],n(f[7]))),el('small',T.eve(f[8],n(f[9]))));else td(T.c.fc,...k,el('div',T.snow(f[0],n(f[1]))),el('small',T.dayw(f[2],f[3],n(f[4]))));
const g=el('a',T.gm);g.href=`https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lon}`+(M[$('st').value]?'&origin='+encodeURIComponent($('st').value):'');const ile=km(r),mst=$('st');let od;if(ile!==null)od=[el('b',ile+' km'),el('small',T.od(mst.value==='@'?'':mst.selectedOptions[0].textContent))];
else if(info===T.locw)od=[el('div','…')];else{const b=el('button',T.pokaz,'lnk');b.type='button';b.setAttribute('aria-label',T.pokazA+r.name);b.addEventListener('click',()=>{lokalizacja(true);draw()});od=[b]}
nowa(g);td(T.c.way,...od,g);
const a=el('a',T.mb);a.href=mbl(r.meteoblue);nowa(a);a.setAttribute('aria-label',T.mba+r.name);td('Meteoblue',a);return tr}));
$('more').hidden=V.length<=lim}
Promise.all(['osrodki.json','prognoza.json','miasta.json'].map(u=>fetch(BASE+u).then(r=>{if(!r.ok)throw 0;return r.json()}))).then(([o,p,m])=>{P=p;G=o.granice;M=m;const F=new Map(p.dane);
R=o.osrodki.map(v=>{const r=Object.fromEntries(o.kolumny.map((k,i)=>[k,v[i]]));r.f=F.get(r.id);return r});
P.dni.forEach((d,i)=>{const b=el('button');b.append(el('b',fd(d,{weekday:'short',day:'numeric',month:'numeric'})),el('small',''));b.addEventListener('click',()=>{day=i;lim=40;draw()});$('days').append(b)});
const c=P.progi,best=P.dni.map((_,i)=>R.filter(r=>r.f&&r.f[i]&&r.f[i][5]).length),ti=P.cele.map(d=>P.dni.indexOf(d)).filter(i=>i>=0);day=ti.reduce((a,b)=>best[b]>best[a]?b:a,ti[0]??0);
// Link z alertu: ?d=RRRR-MM-DD&o=id ośrodka&n=1 (nocna jazda)
const qd=QS.get('d'),qi=P.dni.indexOf(qd);if(/^\d{4}-\d\d-\d\d$/.test(qd||'')){fo=R.find(r=>r.id===+QS.get('o'))||null;$('noc').checked=QS.get('n')==='1';if(/^[1-5]$/.test(QS.get('s')||''))$('mi').value=QS.get('s');
if(qi>=0)day=qi;if(fo)ramka(qd,qi)}
const t=s=>new Date(s).toLocaleString(LOC,{timeZone:'Europe/Warsaw',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
$('lead').textContent=T.lead(t(P.sprawdzono));
$('swp').textContent=T.sw(c.min_swiezy_snieg_cm,c.okno_sniegu_h);const[a,b]=c.godziny_jazdy;$('rules').append(...T.rules(c,a,b).map(([k,v,x])=>{const e=el('li');e.append(el('b',k+': '),v,el('span',x));return e}));
$('nrule').append(el('b',T.night[0]),T.night[1](...c.nocna_godziny));const rx=el('p');rx.append(el('b',T.runx),T.runt);$('nrule').after(rx);$('src').textContent=T.src(t(P.model),t(P.sprawdzono));
const y=$('why');y.hidden=false;document.addEventListener('click',e=>{if(!y.contains(e.target))y.open=false});addEventListener('keydown',e=>{if(e.key==='Escape'&&y.open){y.open=false;y.firstElementChild.focus()}});
for(const m in M){const o=el('option',L==='en'&&m==='Warszawa'?'Warsaw':m);o.value=m;$('st').append(o)}try{$('st').value=localStorage.getItem('start')||''}catch{}
$('st').addEventListener('input',()=>{info='';if($('st').value==='@')return lokalizacja();zapamietaj($('st').value)});
$('so').addEventListener('input',()=>{info='';if($('so').value==='blisko'&&!$('st').value)lokalizacja()});
for(const i of['q','kr','dl','kz','ok','sw','st','od','noc','mi','so'])$(i).addEventListener('input',()=>{lim=40;draw()});$('more').addEventListener('click',()=>{lim+=80;draw()});
if($('st').value==='@')lokalizacja();draw();let w=innerWidth;addEventListener('resize',()=>{if(innerWidth!==w){w=innerWidth;draw()}})}).catch(()=>{$('lead').textContent=T.err});
for(const a of document.querySelectorAll('.lang a'))if(location.search&&!QS.has('code'))a.href=a.getAttribute('href')+location.search;
if(window.SNOW?.url){const s=document.createElement('script');s.src=BASE+'konto.js';document.body.append(s)}
}
