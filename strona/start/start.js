// Strona startowa: pokaz działania na prawdziwej prognozie. Mapa z listą ośrodków jest w ../app.js.
{
const H=document.documentElement,EN=H.lang==='en',B=H.dataset.baza,LOC=EN?'en-GB':'pl-PL',$=i=>document.getElementById(i),rad=Math.PI/180;
const n=x=>EN?String(x):String(x).replace('.',',');
const T=EN?{own:'Point on the map',cap:'Example for the place and radius set above',capx:'Example from outside the radius set above',head:(m,k)=>`${m}, up to ${k} km away`,here:'Your point',days:(k,o)=>(o?'at least ':'')+(k===1?'one ski day':`${k} ski days in a row`),
none:d=>`No resort in this area meets every condition by ${d}.`,near:(o,k)=>`The nearest one is ${o}, ${k} km away.`,set:k=>`Set the radius to ${k} km`,nil:'It is worth checking again tomorrow: the forecast is updated four times a day.',
more:k=>`and ${k} more on the map`,week:(o,k,x)=>`${o}: ${T.days(k,x)} in the current forecast.`,snow:'fresh snow',max:t=>`max. ${t} °C`,cloud:k=>`cloud ${k}%`,wind:k=>`gusts ${k} km/h`,
rules:(c,a,b)=>[['Fresh snow',`at least ${c.min_swiezy_snieg_cm} cm in the ${c.okno_sniegu_h} hours before ${a}:00`],['Frost',`below ${c.max_temperatura_c} °C from ${a}:00 to ${b}:00`],['Cloud',`${c.max_zachmurzenie_proc}% of the sky or less on average`],['Wind',`gusts up to ${c.max_poryw_kmh} km/h`],['Dry day',`${n(c.max_opad_w_dzien_mm)} mm of precipitation or less while you ski`]]}
:{own:'Punkt na mapie',cap:'Przykład dla miejsca i promienia ustawionych wyżej',capx:'Przykład spoza ustawionego wyżej promienia',head:(m,k)=>`${m}, do ${k} km`,here:'Twój punkt',days:(k,o)=>(o?'co najmniej ':'')+(k===1?'jeden dzień jazdy':`${k} dni jazdy z rzędu`),
none:d=>`Do ${d} żaden ośrodek w tym promieniu nie spełni wszystkich warunków.`,near:(o,k)=>`Najbliższy to ${o}, ${k} km.`,set:k=>`Ustaw promień ${k} km`,nil:'Warto zajrzeć jutro, prognoza odświeża się cztery razy dziennie.',
more:k=>`i jeszcze ${k} na mapie`,week:(o,k,x)=>`${o}: w obecnej prognozie ${T.days(k,x)}.`,snow:'świeżego śniegu',max:t=>`maks. ${t} °C`,cloud:k=>`chmury ${k}%`,wind:k=>`porywy ${k} km/h`,
rules:(c,a,b)=>[['Świeży śnieg',`co najmniej ${c.min_swiezy_snieg_cm} cm w ciągu ${c.okno_sniegu_h} godzin przed ${a}:00`],['Mróz',`poniżej ${c.max_temperatura_c} °C od ${a}:00 do ${b}:00`],['Chmury',`średnio najwyżej ${c.max_zachmurzenie_proc}% nieba`],['Wiatr',`porywy do ${c.max_poryw_kmh} km/h`],['Bez opadów',`najwyżej ${n(c.max_opad_w_dzien_mm)} mm w godzinach jazdy`]]};
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const sv=(t,a)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const k in a)e.setAttribute(k,a[k]);return e};
const fd=(s,o)=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c).toLocaleDateString(LOC,o)};
const km=(a,o)=>{const h=Math.sin((o.lat-a[0])*rad/2)**2+Math.cos(a[0]*rad)*Math.cos(o.lat*rad)*Math.sin((o.lon-a[1])*rad/2)**2;return Math.round(12742*Math.asin(Math.sqrt(h)))};
const link=x=>`${B}${EN?'en/':''}?d=${P.dni[x.i]}&o=${x.r.id}`;
let P,G,M,R,own=null;
// Ta sama reguła co run() w ../app.js: pierwszy dzień spełnia wszystkie warunki, kolejne bez nowego śniegu (pole 11).
// Bez pola 11 (starsza prognoza) progi liczymy tutaj.
const good=f=>{const c=P.progi;return f&&f[1]<c.max_temperatura_c&&f[2]<=c.max_zachmurzenie_proc&&f[3]<=c.max_poryw_kmh&&f[4]<=c.max_opad_w_dzien_mm};
const run=(r,i)=>{let k=1,f;while((f=r.f[i+k])&&(f[5]||(f[11]??good(f))))k++;return k};
const trip=(r,i,at)=>{const k=run(r,i);return{r,i,k,open:i+k===r.f.length,km:km(at,r)}};
const place=()=>own||M[$('city').value];
function map(at,max){const s=$('map'),W=s.clientWidth||600,k=Math.cos(51.2*rad),x0=9.4,x1=24.2,y0=46.3,y1=54.9,z=W/((x1-x0)*k),X=l=>(l-x0)*k*z,Y=l=>(y1-l)*z;
s.setAttribute('viewBox',`0 0 ${W} ${(y1-y0)*z}`);s.replaceChildren();s.inv=(x,y)=>[y1-y/z,x0+x/(k*z)];
for(const c in G)s.append(sv('path',{class:'c',d:'M'+G[c].map(p=>X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join('L')+'Z'}));
const dots=[[],[],[]];for(const r of R){const h=r.first>=0;dots[!h?0:km(at,r)<=max?2:1].push(sv('circle',{class:!h?'d':km(at,r)<=max?'h':'far',cx:X(r.lon),cy:Y(r.lat),r:h?(W<500?4:6):W<500?1.4:2.2}))}
s.append(...dots[0],sv('ellipse',{class:'r',cx:X(at[1]),cy:Y(at[0]),rx:max/(111.2*Math.cos(at[0]*rad))*k*z,ry:max/111.2*z}),...dots[1],...dots[2],sv('circle',{class:'home',cx:X(at[1]),cy:Y(at[0]),r:8}))}
function draw(){const at=place(),max=+$('rad').value,name=own?T.here:$('city').selectedOptions[0].textContent;$('radv').textContent=max+' km';
const all=R.filter(r=>r.first>=0).map(r=>trip(r,r.first,at)).sort((a,b)=>a.km-b.km),V=all.filter(x=>x.km<=max),box=$('list');
map(at,max);$('where').textContent=T.head(name,max);
if(V.length){const rest=V.length-3;box.replaceChildren(el('ul',{},...V.slice(0,3).map(x=>el('li',{},el('a',{href:link(x)},el('b',{textContent:x.r.name}),el('span',{className:'km',textContent:x.km+' km'}),el('small',{textContent:`${fd(P.dni[x.i],{weekday:'long',day:'numeric',month:'long'})}, ${T.days(x.k,x.open)}`}))))));if(rest>0)box.append(el('p',{textContent:T.more(rest)}))}
else{box.replaceChildren(el('p',{textContent:T.none(fd(P.dni.at(-1),{day:'numeric',month:'long'}))+' '+(all[0]?T.near(all[0].r.name,all[0].km):T.nil)}));const to=all[0]&&Math.ceil(all[0].km/25)*25;
if(to&&to<=+$('rad').max)box.append(el('button',{type:'button',textContent:T.set(to),onclick:()=>{$('rad').value=to;draw();$('rad').focus()}}))}
sms(V.length?V:all.slice(0,1),at);$('cap').textContent=V.length?T.cap:T.capx;
const best=(V.length?V:all).reduce((a,b)=>b.k>a.k?b:a,V[0]||all[0]);$('weekbox').hidden=!best;if(best)week(best)}
const plain=s=>s.replace(/ł/g,'l').replace(/Ł/g,'L').replace(/[–—]/g,'-').normalize('NFD').replace(/[^\x20-\x7e]/g,'');
// Wzór: tresc() w supabase/functions/_shared/logika.ts. Najwcześniejszy termin alertu, a w nim najbliższy ośrodek.
const DNI=EN?['Sun','Mon','Tue','Wed','Thu','Fri','Sat']:['nd','pn','wt','sr','czw','pt','sob'];
const sd=s=>{const[a,b,c]=s.split('-').map(Number);return`${DNI[new Date(a,b-1,c).getDay()]} ${c}.${String(b).padStart(2,'0')}`};
function sms(V,at){$('smsbox').hidden=!V.length;if(!V.length)return;
const on=i=>V.filter(x=>x.r.f[i]?.[5]),all=P.dni.map((_,i)=>i).filter(i=>on(i).length),i=all.find(i=>P.cele.includes(P.dni[i]))??all[0],W=on(i),x=trip(W[0].r,i,at),f=x.r.f[i],od=sd(P.dni[i]);
const when=(x.open?'min. ':'')+x.k+(EN?(x.k===1?' ski day':' ski days'):(x.k===1?' dzien jazdy':' dni jazdy'))+(x.open?(EN?' from ':' od ')+od:x.k===1?' '+od:` ${od}-${sd(P.dni[i+x.k-1])}`);
const more=W.length>1?(EN?` +${W.length-1} more.`:` +${W.length-1} innych.`):'';
$('smst').replaceChildren(`Snow Alert: ${plain(x.r.name).slice(0,28).trim()} (${x.km} km), ${when}, ${f[0]} cm ${EN?'of snow, max':'sniegu, maks.'} ${f[1]}C.${more} `,el('span',{textContent:EN?'link to the map':'link do mapy'}))}
function week(x){$('wname').textContent=T.week(x.r.name,x.k,x.open);$('week').replaceChildren(...P.dni.map((d,i)=>{const f=x.r.f[i];return el('li',{className:i>=x.i&&i<x.i+x.k?'on':''},el('b',{textContent:fd(d,{weekday:'short',day:'numeric',month:'numeric'})}),el('div',{className:'cm',textContent:f?f[0]+' cm':'–'}),el('div',{},...(f?[T.max(n(f[1])),T.cloud(f[2]),T.wind(f[3])].map(t=>el('span',{className:'q',textContent:t})):[])))}))}
if(window.SNOW?.url&&window.SNOW.klucz){$('soon').hidden=true;$('live').hidden=false}
Promise.all(['osrodki.json','prognoza.json','miasta.json'].map(u=>fetch(B+u).then(r=>{if(!r.ok)throw 0;return r.json()}))).then(([o,p,m])=>{P=p;G=o.granice;M=m;const F=new Map(p.dane);
R=o.osrodki.map(v=>{const r=Object.fromEntries(o.kolumny.map((k,i)=>[k,v[i]]));r.f=F.get(r.id)||[];r.first=r.gondolas+r.chairs?r.f.findIndex(f=>f&&f[5]):-1;return r});
const c=$('city');for(const k in M)c.append(el('option',{value:k,textContent:EN&&k==='Warszawa'?'Warsaw':k}));c.value='Kraków';
const near=Math.min(...R.filter(r=>r.first>=0).map(r=>km(M[c.value],r)));$('rad').value=[200,300,400].find(k=>k>=near)||200;
c.addEventListener('input',()=>{own=null;c.querySelector('[value=""]')?.remove();draw()});$('rad').addEventListener('input',draw);
$('map').addEventListener('click',e=>{const b=$('map').getBoundingClientRect();own=$('map').inv(e.clientX-b.left,e.clientY-b.top);if(!c.querySelector('[value=""]'))c.prepend(el('option',{value:'',textContent:T.own}));c.value='';draw()});
const[a,b]=P.progi.godziny_jazdy;$('rules').replaceChildren(...T.rules(P.progi,a,b).flatMap(([k,v])=>[el('dt',{textContent:k}),el('dd',{textContent:v})]));
$('demo').hidden=false;draw();let w=innerWidth;addEventListener('resize',()=>{if(innerWidth!==w){w=innerWidth;draw()}})}).catch(()=>{for(const i of['demo','weekbox','smsbox','rulebox'])$(i).hidden=true;$('fail').hidden=false});
}
