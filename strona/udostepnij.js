// Udostępnianie jednego ośrodka i dnia: link z podglądem na Facebooka i pionowa grafika na Instagram Story.
// Grafika powstaje w przeglądarce. Nie ma na niej ani w linku niczego o osobie, która udostępnia.
if(window.SNOW){
const EN=document.documentElement.lang==='en',LOC=EN?'en-GB':'pl-PL';
const t=EN?{h:'Share this alert',hp:'Share this forecast',alt:'Graphic for a Story with this resort',story:'Share to Story',dl:'Download graphic',fb:'Share on Facebook',copy:'Copy link',copied:'Link copied.',copybad:'Could not copy. The link is: ',close:'Close',bad:'The graphic could not be created. You can still share the link.',sharebad:'Sharing did not work. Download the graphic and add it in Instagram.',
how:['Tap “Share to Story” and choose Instagram, then Story.','Add the “Link” sticker and paste. We have already copied the link for you.'],howD:['Download the graphic and send it to your phone.','Add it to your Story in Instagram.','Add the “Link” sticker and paste the copied link.'],why:'Instagram does not let websites add a link to a Story by themselves.',
tag:'Snow alert',tagp:'Forecast',not:'Does not meet every alert condition',snow:'fresh snow',temp:'max. temperature',wind:'wind gusts',see:'Check it on snowalert.pl',src:d=>`Forecast from ${d}: ECMWF via Open-Meteo. Map: © OpenStreetMap`}
:{h:'Udostępnij alert',hp:'Udostępnij prognozę',alt:'Grafika na Story z tym ośrodkiem',story:'Udostępnij na Story',dl:'Pobierz grafikę',fb:'Udostępnij na Facebooku',copy:'Kopiuj link',copied:'Link skopiowany.',copybad:'Nie udało się skopiować. Link: ',close:'Zamknij',bad:'Nie udało się przygotować grafiki. Możesz udostępnić sam link.',sharebad:'Nie udało się udostępnić. Pobierz grafikę i dodaj ją w Instagramie.',
how:['Kliknij „Udostępnij na Story” i wybierz Instagram, a potem Story.','Dodaj naklejkę „Link” i wklej adres. Skopiujemy go za Ciebie.'],howD:['Pobierz grafikę i prześlij ją na telefon.','Dodaj ją w Instagramie do Story.','Dodaj naklejkę „Link” i wklej skopiowany link.'],why:'Instagram nie pozwala stronom samodzielnie dodać linku do Story.',
tag:'Alert śniegowy',tagp:'Prognoza',not:'Nie spełnia wszystkich warunków alertu',snow:'świeżego śniegu',temp:'maks. temperatura',wind:'porywy wiatru',see:'Sprawdź na snowalert.pl',src:d=>`Prognoza z ${d}: ECMWF przez Open-Meteo. Mapa: © OpenStreetMap`};
const el=(tag,p={},...k)=>{const x=Object.assign(document.createElement(tag),p);x.append(...k);return x};
const W=1080,H=1920,X=80,F=(px,w)=>`${w} ${px}px Overpass, "Segoe UI", sans-serif`;
const linie=(c,s,maks)=>s.split(/\s+/).reduce((l,w)=>{const p=l.at(-1)?l.at(-1)+' '+w:w;if(l.at(-1)&&c.measureText(p).width>maks)l.push(w);else l[l.length-1]=p;return l},['']);
// Instagram zasłania ok. 250 px u góry i 340 px u dołu, więc treść jest pomiędzy.
// Bez kompletu warunków grafika jest prognozą, nie alertem: bez czerwieni, z informacją o tym i z chmurami.
async function grafika(a){const tag=a.ok?t.tag:t.tagp,tekst=[a.r.name,a.data,a.seria,a.pogoda,...Object.values(t).filter(x=>typeof x==='string')].join('');await Promise.all([400,600,800].map(w=>document.fonts.load(F(40,w),tekst)));
const k=el('canvas',{width:W,height:H}),c=k.getContext('2d'),pisz=(s,x,y,px,w,kol='#fff')=>{c.font=F(px,w);c.fillStyle=kol;c.fillText(s,x,y)};
c.fillStyle='#0b5cad';c.fillRect(0,0,W,H);
// Mapa: wycinek wokół ośrodka
const y0=990,y1=1400,z=150,q=Math.cos(51.2*Math.PI/180),mx=W/2,my=(y0+y1)/2,P=(lon,lat)=>[mx+(lon-a.r.lon)*q*z,my-(lat-a.r.lat)*z];
c.save();c.beginPath();c.rect(0,y0,W,y1-y0);c.clip();c.lineWidth=4;c.strokeStyle='#0b5cad';c.fillStyle='#fff';
for(const g in a.G){c.beginPath();a.G[g].forEach(p=>c.lineTo(...P(...p)));c.closePath();c.fill();c.stroke()}
c.fillStyle='#8fb3d6';for(const r of a.R){c.beginPath();c.arc(...P(r.lon,r.lat),4,0,7);c.fill()}
for(const[r,kol]of[[46,'#0b5cad'],[41,'#ffd23c'],[30,'#fff'],[25,a.ok?'#e3202b':'#0b5cad']]){c.fillStyle=kol;c.beginPath();c.arc(mx,my,r,0,7);c.fill()}c.restore();
c.strokeStyle='#fff';c.lineWidth=8;c.lineCap='round';for(const s of[90,30,150]){const x=26*Math.cos(s*Math.PI/180),y=26*Math.sin(s*Math.PI/180);c.beginPath();c.moveTo(X+26-x,290-y);c.lineTo(X+26+x,290+y);c.stroke()}
pisz('Snow Alert',X+72,305,46,800);
c.font=F(36,800);const tw=c.measureText(tag).width;c.fillStyle=a.ok?'#e3202b':'#fff';c.beginPath();c.roundRect(W-X-tw-40,258,tw+40,64,8);c.fill();pisz(tag,W-X-tw-20,303,36,800,a.ok?'#fff':'#0b5cad');
let L,px;for(px of[116,100,88,76,66,56,48]){c.font=F(px,800);L=linie(c,a.r.name,W-2*X);if(L.length<=(px>76?2:3)&&L.every(s=>c.measureText(s).width<=W-2*X))break}
const opis=(a.ok?[a.data,a.seria]:[a.data,t.not,a.pogoda]).filter(Boolean);let y=575-(L.length*px*1.05+opis.length*64)/2+px*.8;for(const s of L){pisz(s,X,y,px,800);y+=px*1.05}
y+=px*.2+58-px*1.05;for(const s of opis){let p=50;do{c.font=F(p,600)}while(c.measureText(s).width>W-2*X&&(p-=2)>28);pisz(s[0].toUpperCase()+s.slice(1),X,y,p,600);y+=64}
[[a.snieg+' cm',t.snow],[a.temp+' °C',t.temp],[a.poryw+' km/h',t.wind]].forEach(([v,o],i)=>{const x=X+i*(W-2*X+30)/3;let p=82;do{c.font=F(p,800)}while(c.measureText(v).width>285&&--p);pisz(v.replace('-','−'),x,888,p,800,'#ffd23c');pisz(o,x,932,31,400)});
c.textAlign='center';pisz(t.see,W/2,1484,60,800);
// Pod spodem zostaje miejsce na naklejkę „Link”.
pisz(t.src(new Date(a.sprawdzono).toLocaleDateString(LOC,{timeZone:'Europe/Warsaw',day:'numeric',month:'long',year:'numeric'})),W/2,1690,25,400);
return new Promise((ok,zle)=>k.toBlob(b=>b?ok(b):zle(new Error('canvas')),'image/png'))}

const D=el('dialog',{id:'ud',ariaLabel:t.h});document.body.append(D);let img;D.addEventListener('close',()=>{if(img)URL.revokeObjectURL(img);img=null;D.replaceChildren()});
SNOW.udostepnij=async a=>{
const url=`${location.origin}${EN?'/en':''}/a/${a.r.id}/${a.dzien}${a.noc?'/noc':''}`,msg=el('p');msg.setAttribute('role','status');
const btn=(s,fn,c='')=>{const b=el('button',{type:'button',textContent:s,className:c});b.addEventListener('click',fn);return b};
// Bez await przed navigator.share: Safari wymaga, żeby okno systemowe otworzyło się od razu po kliknięciu.
const kopiuj=()=>{let p;try{p=navigator.clipboard.writeText(url)}catch(e){p=Promise.reject(e)}return p.then(()=>{msg.textContent=t.copied},()=>{msg.textContent=t.copybad+url})};
const podglad=el('img',{alt:t.alt}),kroki=el('ol'),akcje=el('div',{className:'act'}),fb=el('a',{className:'fb',textContent:t.fb,target:'_blank',rel:'noopener',href:'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url)});
akcje.append(fb,btn(t.copy,kopiuj));
D.ariaLabel=a.ok?t.h:t.hp;D.replaceChildren(el('h2',{textContent:a.ok?t.h:t.hp}),el('p',{textContent:`${a.r.name}, ${a.data}`}),podglad,akcje,msg,kroki,el('p',{className:'note',textContent:t.why}),el('div',{className:'act'},btn(t.close,()=>D.close())));
D.showModal();D.scrollTop=0;
let b;try{b=await grafika(a)}catch{if(akcje.isConnected){podglad.remove();msg.textContent=t.bad}return}
if(!akcje.isConnected)return;
podglad.src=img=URL.createObjectURL(b);const nazwa=`snow-alert-${a.r.id}-${a.dzien}.png`,plik=new File([b],nazwa,{type:'image/png'});
// Na komputerze systemowe okno udostępniania zwykle nie ma Instagrama, więc tam proponujemy pobranie.
const tel=matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[plik]});
const pobierz=el('a',{className:tel?'fb':'fb pri',textContent:t.dl,href:img,download:nazwa});if(!tel)pobierz.addEventListener('click',()=>kopiuj());
if(tel)akcje.prepend(btn(t.story,()=>{kopiuj();navigator.share({files:[plik]}).catch(e=>{if(e.name!=='AbortError')msg.textContent=t.sharebad})},'pri'));
if(tel)akcje.append(pobierz);else akcje.prepend(pobierz);
kroki.append(...(tel?t.how:t.howD).map(s=>el('li',{textContent:s})))};
}
