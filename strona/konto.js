// Konto i alerty SMS. Wczytywane tylko wtedy, gdy konfiguracja.js ma adres funkcji api z Neon.
{
const H=document.documentElement,EN=H.lang==='en',B=H.dataset.baza||'',C=window.SNOW,$=i=>document.getElementById(i);
const t=EN?{h:'SMS alerts',intro:'We will text you when resorts you choose get fresh snow, frost and good weather. You get a link to the map and the forecast.',when:'We check once a day at 17:30. You get at most one text a day, and only when the conditions are met. The text says how many ski days in a row the forecast shows.',when1:'We look at the day after tomorrow and the coming weekend.',when2:'We look at every trip that can start within the next 7 days. The further ahead, the less certain the forecast.',google:'Sign in with Google',close:'Close',out:'Sign out',priv:'Privacy policy',
phone:'Phone number',phoneL:'Number with country code',phoneP:'+48 601 234 567',send:'Send code',consent:'By entering your number you agree to receive alerts by SMS. You can turn them off here at any time.',code:'Code from the SMS',confirm:'Confirm',change:'Change number',crit:'Which alerts do you want?',on:'Send me SMS alerts',countries:'Countries',KR:['Poland','Czechia','Slovakia','Austria'],city:'Where you live',cityP:'Town or village',loc:'Use my location',locbad:'We could not read your location. Type the name of your town.',far:'There is no town from our list near you. Type the name of the closest one.',nocity:'Choose a town from the list.',dist:'Radius in km (straight line)',distbad:'Enter a radius from 10 to 1000 km.',distcity:'To use a radius, enter where you live.',mind:'Length of the trip',md:k=>k===1?'1 ski day or more':`at least ${k} ski days in a row`,cnt:(k,r)=>`${k} ${k===1?'resort matches':'resorts match'} these settings${r?` within ${r} km`:''}.`,geo:'Towns: GeoNames (CC BY 4.0). We store only the town, not your address.',big:'Only resorts with a chairlift or gondola',day:'Daytime skiing',night:'Night skiing',save:'Save',saved:'Saved.',del:'Delete account',delq:'Click again to permanently delete your account and number.',delnum:'Remove number',
sent:'We have sent the code. It is valid for 10 minutes.',m:{ok:'Done.',numer:'Check the number. We support Poland, Czechia, Slovakia, Austria and Germany.',czekaj:'Wait a minute before the next code.',limit:'The daily limit of codes has been reached. Try again tomorrow.',kod:'The code is wrong or has expired.',niedostepne:'SMS sending is unavailable right now. Try again later.',zaloguj:'Sign in again.',blad:'Something went wrong. Try again.',puste:'Choose at least one country and daytime or night skiing.'}}
:{h:'Alerty SMS',intro:'Wyślemy Ci SMS, gdy w wybranych ośrodkach będzie świeży śnieg, mróz i dobra pogoda. W wiadomości jest link do mapy i prognozy.',when:'Sprawdzamy raz dziennie o 17:30. Dostaniesz najwyżej jeden SMS dziennie i tylko wtedy, gdy warunki są spełnione. W wiadomości piszemy, ile dni jazdy z rzędu widać w prognozie.',when1:'Sprawdzamy pojutrze i najbliższy weekend.',when2:'Sprawdzamy każdy wyjazd, który może zacząć się w ciągu 7 dni. Im dalszy termin, tym prognoza jest mniej pewna.',google:'Zaloguj się przez Google',close:'Zamknij',out:'Wyloguj się',priv:'Polityka prywatności',
phone:'Numer telefonu',phoneL:'Numer z kierunkowym kraju',phoneP:'+48 601 234 567',send:'Wyślij kod',consent:'Podając numer, zgadzasz się na alerty SMS. Możesz je tu wyłączyć w każdej chwili.',code:'Kod z SMS-a',confirm:'Potwierdź',change:'Zmień numer',crit:'Jakie alerty chcesz dostawać?',on:'Wysyłaj mi alerty SMS',countries:'Kraje',KR:['Polska','Czechy','Słowacja','Austria'],city:'Miejsce zamieszkania',cityP:'Miejscowość',loc:'Użyj mojej lokalizacji',locbad:'Nie udało się odczytać lokalizacji. Wpisz nazwę miejscowości.',far:'W pobliżu nie ma miejscowości z naszej listy. Wpisz nazwę najbliższej.',nocity:'Wybierz miejscowość z listy.',dist:'Promień w km (w linii prostej)',distbad:'Wpisz promień od 10 do 1000 km.',distcity:'Żeby ustawić promień, podaj miejsce zamieszkania.',mind:'Długość wyjazdu',md:k=>k===1?'1 dzień jazdy lub więcej':`co najmniej ${k} dni jazdy z rzędu`,cnt:(k,r)=>`${k===1?'Pasuje':k%10>1&&k%10<5&&(k%100<12||k%100>14)?'Pasują':'Pasuje'} ${k} ${k===1?'ośrodek':k%10>1&&k%10<5&&(k%100<12||k%100>14)?'ośrodki':'ośrodków'}${r?` w promieniu ${r} km`:''}.`,geo:'Miejscowości: GeoNames (CC BY 4.0). Zapisujemy tylko miejscowość, bez adresu.',big:'Tylko ośrodki z krzesłem lub gondolą',day:'Jazda w dzień',night:'Nocna jazda',save:'Zapisz',saved:'Zapisano.',del:'Usuń konto',delq:'Kliknij jeszcze raz, żeby na stałe usunąć konto i numer.',delnum:'Usuń numer',
sent:'Kod został wysłany. Jest ważny 10 minut.',m:{ok:'Gotowe.',numer:'Sprawdź numer. Obsługujemy Polskę, Czechy, Słowację, Austrię i Niemcy.',czekaj:'Odczekaj minutę przed kolejnym kodem.',limit:'Dzienny limit kodów został wykorzystany. Spróbuj jutro.',kod:'Kod jest błędny albo wygasł.',niedostepne:'Wysyłka SMS jest teraz niedostępna. Spróbuj później.',zaloguj:'Zaloguj się ponownie.',blad:'Coś poszło nie tak. Spróbuj ponownie.',puste:'Wybierz co najmniej jeden kraj oraz jazdę w dzień lub nocną.'}};
const e=(tag,p={},...k)=>{const x=Object.assign(document.createElement(tag),p);x.append(...k);return x};
const D=e('dialog',{ariaLabel:t.h});document.body.append(D);
let user,wait=null,lastMsg=['',false];
const say=(m,err)=>{lastMsg=[m,err];const x=$('msg');if(x){x.textContent=m;x.className=err?'err':''}};
const btn=(txt,fn,c='')=>{const b=e('button',{type:'button',textContent:txt,className:c});b.addEventListener('click',async()=>{b.disabled=true;try{await fn(b)}catch{say(t.m.blad,true)}b.disabled=false});return b};
const lab=(txt,x)=>e('label',{className:'v'},txt,x),chk=(id,txt,on)=>e('label',{},e('input',{type:'checkbox',id,checked:on}),txt);
// Sesja to losowy token w pamięci przeglądarki; w bazie jest tylko jego skrót.
const LS=localStorage,wyjdz=()=>{LS.removeItem('sesja');user=null;wait=null};
async function api(akcja,x={}){const r=await fetch(C.url,{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+(LS.getItem('sesja')||'')},body:JSON.stringify({akcja,jezyk:EN?'en':'pl',...x})});
const j=await r.json().catch(()=>({}));if(j.wynik==='zaloguj'){wyjdz();lastMsg=[t.m.zaloguj,true]}return j}
const call=async(akcja,x)=>(await api(akcja,x)).wynik||'blad';
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
// Sekret zostaje w tej karcie. Bez niego kod z adresu powrotu do niczego się nie przyda.
async function zaloguj(){const sekret=b64(crypto.getRandomValues(new Uint8Array(32)));sessionStorage.setItem('logowanie',sekret);
location.href=`${C.url}logowanie?jezyk=${EN?'en':'pl'}&wyzwanie=${b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sekret)))}`}
const res=w=>say(t.m[w]||t.m.blad,w!=='ok');
const foot=(...k)=>e('div',{className:'act'},...k,btn(t.close,()=>D.close()));
const priv=()=>e('p',{className:'note'},e('a',{href:EN?'privacy.html':'prywatnosc.html',textContent:t.priv}));
// Miejscowości (GeoNames): szukanie bez polskich znaków i najbliższa miejscowość liczone w przeglądarce.
const fold=s=>s.toLowerCase().replace(/ł/g,'l').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\s,-]+/g,' ').trim();
const km=(a,b)=>{const r=Math.PI/180,h=Math.sin((b[0]-a[0])*r/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((b[1]-a[1])*r/2)**2;return Math.round(12742*Math.asin(Math.sqrt(h)))};
let dane;const wczytaj=()=>dane??=Promise.all(['miejscowosci.json','osrodki.json'].map(f=>fetch(B+f).then(r=>{if(!r.ok)throw 0;return r.json()}))).then(([m,o])=>({
G:m.dane.map(([n,i,lat,lon])=>{const[k,r]=m.regiony[i].split('|'),l=[n,r!==n&&r,k].filter(Boolean).join(', ');return{l,f:fold(l),n:fold(n),lat,lon}}),inne:Object.fromEntries(Object.entries(m.inne).map(([a,b])=>[fold(a),fold(b)])),
O:o.osrodki.map(v=>Object.fromEntries(o.kolumny.map((k,i)=>[k,v[i]])))})).catch(x=>{dane=null;throw x});
// Kolejność: pełna nazwa, polska nazwa zagranicznego miasta (Lipsk to też miasto na Podlasiu), początek nazwy.
const szukaj=(d,q,ile)=>{q=fold(q);if(!q)return[];const a=x=>d.G.filter(g=>g.f===x||g.n===x);return[...new Set([...a(q),...a(d.inne[q]),...d.G.filter(g=>g.f.startsWith(q))])].slice(0,ile)};
async function draw(){const msg=e('p',{id:'msg'});msg.setAttribute('role','status');
if(!user){D.replaceChildren(e('h2',{textContent:t.h}),e('p',{textContent:t.intro}),e('p',{className:'note',textContent:t.when}),foot(btn(t.google,zaloguj,'pri')),msg,priv());return say(...lastMsg)}
const st=await api('stan');if(!user)return draw();if(st.wynik!=='ok')throw 0;user=st;
const u=st.ustawienia||{kraje:['PL','CZ','SK','AT'],tylko_krzeslo:true,w_dzien:true,nocna:false,sms:true,miejsce:null,lat:null,lon:null,promien_km:null,min_dni:1},nr=st.numer;
let po;const K=[e('h2',{textContent:t.h}),e('p',{className:'note',textContent:user.email}),e('h3',{textContent:t.phone})];
if(nr&&!wait)K.push(e('p',{},'+'+nr),e('div',{className:'act'},btn(t.change,()=>{wait='new';lastMsg=['',false];return draw()}),btn(t.delnum,async()=>{const w=await call('usun_numer');lastMsg=[t.m[w]||t.m.blad,w!=='ok'];await draw()})));
else if(wait==='code'){const i=e('input',{id:'kod',inputMode:'numeric',autocomplete:'one-time-code',maxLength:6});K.push(lab(t.code,i),e('div',{className:'act'},btn(t.confirm,async()=>{const w=await call('potwierdz',{kod:i.value.trim()});if(w!=='ok')return res(w);wait=null;lastMsg=[t.m.ok,false];await draw()},'pri'),btn(t.change,()=>{wait='new';lastMsg=['',false];return draw()})))}
else{const i=e('input',{id:'nr',type:'tel',autocomplete:'tel',placeholder:t.phoneP});K.push(lab(t.phoneL,i),e('p',{className:'note',textContent:t.consent}),btn(t.send,async()=>{const w=await call('wyslij',{numer:i.value});if(w!=='ok')return res(w);wait='code';lastMsg=[t.sent,false];await draw();$('kod').focus()},'pri'))}
if(nr&&!wait){const d=await wczytaj();
let dom=u.lat===null?null:{l:u.miejsce,lat:+u.lat,lon:+u.lon};
const lista=e('datalist',{id:'a-lista'}),city=e('input',{id:'a-m',autocomplete:'off',placeholder:t.cityP,value:u.miejsce||''});city.setAttribute('list','a-lista');
const dist=e('input',{id:'a-km',type:'number',inputMode:'numeric',min:10,max:1000,step:10,value:u.promien_km??''});
const mind=e('select',{id:'a-min'},...[1,2,3,4,5].map(k=>e('option',{value:k,textContent:t.md(k)})));mind.value=u.min_dni;
const ile=e('p',{id:'a-ile'}),kiedy=e('p',{className:'note'});ile.setAttribute('role','status');
const kraje=()=>['PL','CZ','SK','AT'].filter(k=>$('a-'+k).checked);
const licz=()=>{const r=dom&&+dist.value||null,K=kraje();ile.textContent=t.cnt(d.O.filter(o=>K.includes(o.country)&&(!$('a-big').checked||o.gondolas+o.chairs>0)&&(!r||km([dom.lat,dom.lon],[o.lat,o.lon])<=r)).length,r);kiedy.textContent=t.when+' '+(+mind.value>1&&$('a-day').checked?t.when2:t.when1)};
const ustaw=g=>{dom=g;if(g){city.value=g.l;if(!dist.value)dist.value=200}licz()};
city.addEventListener('input',()=>{const w=szukaj(d,city.value,8);lista.replaceChildren(...w.map(g=>e('option',{value:g.l})));dom=w.find(g=>g.l===city.value)||null;if(dom)ustaw(dom);else licz()});
city.addEventListener('change',()=>{if(!dom||dom.l!==city.value)ustaw(szukaj(d,city.value,1)[0]||null)});
const gdzie=btn(t.loc,async()=>{let p;try{p=await new Promise((ok,zle)=>navigator.geolocation.getCurrentPosition(ok,zle,{timeout:15000,maximumAge:6e5}))}catch{return say(t.locbad,true)}
const c=[p.coords.latitude,p.coords.longitude],n=d.G.reduce((a,g)=>{const k=km(c,[g.lat,g.lon]);return k<a.k?{k,g}:a},{k:50});if(!n.g)return say(t.far,true);say('');ustaw(n.g)});
const pola=e('div',{},chk('a-sms',t.on,u.sms),e('div',{className:'row dom'},lab(t.city,city),lista,lab(t.dist,dist)),e('p',{},gdzie),lab(t.mind,mind),e('div',{className:'row',role:'group',ariaLabel:t.countries},...['PL','CZ','SK','AT'].map((k,i)=>chk('a-'+k,t.KR[i],u.kraje.includes(k)))),
chk('a-big',t.big,u.tylko_krzeslo),chk('a-day',t.day,u.w_dzien),chk('a-noc',t.night,u.nocna),ile,kiedy);
pola.addEventListener('input',x=>{if(x.target!==city)licz()});po=licz;
K.push(e('h3',{textContent:t.crit}),pola,btn(t.save,async()=>{if(!kraje().length||!($('a-day').checked||$('a-noc').checked))return res('puste');
if(city.value.trim()&&!dom)return say(t.nocity,true);const r=dist.value===''?null:+dist.value;if(dist.validity.badInput||r!==null&&!(Number.isInteger(r)&&r>=10&&r<=1000))return say(t.distbad,true);if(r&&!dom)return say(t.distcity,true);
const w=await call('zapisz',{ustawienia:{sms:$('a-sms').checked,kraje:kraje(),miejsce:dom?.l??null,lat:dom?.lat??null,lon:dom?.lon??null,promien_km:r,min_dni:+mind.value,tylko_krzeslo:$('a-big').checked,w_dzien:$('a-day').checked,nocna:$('a-noc').checked}});if(!user)return draw();if(w!=='ok')return res(w);say(t.saved)},'pri'),e('p',{className:'note',textContent:t.geo}))}
let sure=false;K.push(msg,foot(btn(t.out,async()=>{await call('wyloguj');wyjdz();lastMsg=['',false];await draw()})),btn(t.del,async()=>{if(!sure){sure=true;return say(t.delq,true)}const w=await call('usun_konto');if(w!=='ok')return res(w);wyjdz();lastMsg=[t.m.ok,false];await draw()},'lnk'),priv());
D.replaceChildren(...K);po?.();say(...lastMsg)}
(async()=>{const q=new URLSearchParams(location.search),kod=q.get('code'),wraca=kod||q.has('logowanie');
if(wraca){history.replaceState(null,'',location.pathname);lastMsg=[t.m.blad,true];const sekret=sessionStorage.getItem('logowanie');sessionStorage.removeItem('logowanie');
if(kod&&sekret){const j=await api('sesja',{kod,sekret}).catch(()=>({}));if(j.token){LS.setItem('sesja',j.token);lastMsg=['',false]}}}
user=LS.getItem('sesja')?{}:null;const b=$('acc');b.hidden=false;const open=()=>{D.showModal();draw().catch(()=>say(t.m.blad,true))};b.addEventListener('click',()=>{lastMsg=['',false];open()});if(wraca)open()})();
}
