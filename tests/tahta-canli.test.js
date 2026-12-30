/* Tahta–telefon canlı kanalı: telefonun iletileri imzalı gider, sahte ve yinelenen ileti tahtaya geçmez; gelen yazı verisi süzülür. */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),{webcrypto}=require('crypto');
const soketler=[];
class WS{constructor(){this.readyState=0;soketler.push(this);setImmediate(()=>{this.readyState=1;this.onopen()})}
 send(x){const d=JSON.parse(x);if(d.event==='phx_join')setImmediate(()=>this.onmessage({data:JSON.stringify({topic:d.topic,event:'phx_reply',ref:d.ref,payload:{status:'ok'}})}));else if(d.event==='broadcast'){WS.son=x;soketler.filter(s=>s!==this&&s.readyState===1).forEach(s=>setImmediate(()=>s.onmessage({data:x})))}}
 close(){this.readyState=3;this.onclose&&this.onclose()}}
const w={console,crypto:webcrypto,WebSocket:WS,TextEncoder,setTimeout,clearTimeout,setInterval,clearInterval,btoa,atob,document:{hidden:false,addEventListener(){},removeEventListener(){}},addEventListener(){},removeEventListener(){}};w.window=w;
vm.createContext(w);vm.runInContext(fs.readFileSync('tahta/ortak.js','utf8'),w);const O=w.TahtaOrtak,bekle=()=>new Promise(r=>setTimeout(r,60));
(async()=>{
 const tel=await O.anahtarUret(),kotu=await O.anahtarUret(),gelen=[],telde=[];
 const T=O.Kanal({ad:'K7M4PX',al:(t,v)=>gelen.push([t,v]),acikAnahtar:()=>tel.acik}),P=O.Kanal({ad:'K7M4PX',gizli:tel.gizli,al:(t,v)=>telde.push([t,v])}),K=O.Kanal({ad:'K7M4PX',gizli:kotu.gizli,al(){}}),Y=O.Kanal({ad:'K7M4PX',al(){}});
 await bekle();
 assert(P.yolla('k',{t:'ileri'}));await bekle();assert.strictEqual(JSON.stringify(gelen),'[["k",{"t":"ileri"}]]');
 const kopya=WS.son;soketler[0].onmessage({data:kopya});await bekle();assert.strictEqual(gelen.length,1,'Aynı ileti ikinci kez uygulanmamalı.');
 K.yolla('k',{t:'perde'});Y.yolla('k',{t:'perde'});await bekle();assert.strictEqual(gelen.length,1,'İmzasız ya da başka anahtarla imzalı ileti tahtaya geçmemeli.');
 const bozuk=JSON.parse(kopya);bozuk.payload.payload.v='{"t":"perde"}';bozuk.payload.payload.n+=5;soketler[0].onmessage({data:JSON.stringify(bozuk)});await bekle();assert.strictEqual(gelen.length,1,'Değiştirilmiş ileti geçmemeli.');
 T.yolla('d',{s:2});await bekle();assert(telde.some(x=>x[0]==='d'&&x[1].s===2),'Tahtanın durumu telefona ulaşmalı.');
 assert.strictEqual(O.temizYazi({t:'betik',i:'a',k:.1,n:[]}),null);assert.strictEqual(O.temizYazi({t:'kalem',i:'a',k:9,n:[]}),null);
 const z=O.temizYazi({t:'kalem',i:'a',k:.01,c:'url(x)',n:[[.1,.2],['x',1],null]});assert.strictEqual(z.c,'#000000');assert.strictEqual(z.n.length,1);
 [T,P,K,Y].forEach(x=>x.kapat());
 const m=fs.readFileSync('js/modules/tahta.js','utf8');assert(/imza:a\.acik/.test(m)&&!/imza:a\.gizli/.test(m),'Kayda yalnız açık anahtar yazılır.');
 console.log('Tahta canlı kanal testleri geçti.')
})().catch(e=>{console.error(e);process.exit(1)});
