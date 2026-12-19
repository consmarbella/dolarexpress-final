// Run with node scripts/check-dolarexpress-geo.mjs after npm run build.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read = path => readFileSync('dist/' + path, 'utf8');
const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
assert(urls.length > 0);
const pages = new Map();
const titles = new Set();
let blocks = 0;
function checkOffer(text, name) {
  assert(!/\b(?:15|85)%|850\.000|4,6★|4,6 estrellas|casos publicados con comprobante/i.test(text),name);
}
for (const url of urls) {
  const path = new URL(url).pathname;
  const file = path.slice(1) || 'index';
  const html = read(file+'.html');
  assert.equal(html,read(file+'/index.html'),path);
  assert(!pages.has(path),path);
  pages.set(path,html);
  assert.equal(html.match(/<h1\b/gi)?.length,1,path);
  const title = html.match(/<title>(.*?)<\/title>/i)?.[1];
  assert(title && !titles.has(title),path);
  titles.add(title);
  assert(html.includes('rel="canonical" href="'+url+'"'),path);
  assert(!/<meta[^>]*noindex/i.test(html),path);
  checkOffer(html,path);
  for(const [,data] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    JSON.parse(data);
    blocks++;
  }
}
for (const name of ['llms.txt','llms-full.txt']) {
  const body = read(name);
  checkOffer(body,name);
  for (const value of ['10%','900.000','1 a 3 días hábiles']) assert(body.includes(value),name);
}
for (const [path,html] of pages) {
  for(const [,link] of html.matchAll(/href="(\/[^"]*|#[^"]+)"/g)){
    const dest=new URL(link,'https://www.dolarexpress.cl'+path);
    assert(pages.has(dest.pathname),path+' -> '+link);
    if(dest.hash) assert(pages.get(dest.pathname).includes('id="'+dest.hash.slice(1)+'"'),path+' -> '+link);
  }
}
const html = pages.get('/cuanto-pagan-por-cupo-dolar');
const nodes = {};
for (const id of ['cupo-usd','tipo-clp','resultado','tiempo-cupo']) {
  assert(html.includes('id="'+id+'"'));
  nodes[id]={valueAsNumber:1000,addEventListener(event,handler){this[event]=handler}};
}
const script = html.match(/<script id="simulador-cupo">([\s\S]*?)<\/script>/)[1];
runInNewContext(script,{document:{getElementById:id=>nodes[id]}},{timeout:1000});
for(const [usd,rate,net] of [[300,1000,270000],[999,1000,899100],[1000,1000,900000],[1001,1000,900900],[2800,1008,2540160],[5000,980,4410000],[299,1000,null],[NaN,1000,null],[1000,0,null],[1000,NaN,null]]){
  nodes['cupo-usd'].valueAsNumber=usd;
  nodes['tipo-clp'].valueAsNumber=rate;
  for (const id of ['cupo-usd','tipo-clp']) {
    nodes[id].input();
    const result=nodes.resultado.textContent;
    const time=nodes['tiempo-cupo'].textContent;
    if (net===null) {
      assert(!result.includes('CLP') && !time);
    } else {
      assert.equal(Number(result.replace(/\D/g,'')),net);
      assert(time.includes(usd>1000?'1 a 3 días':'en minutos'));
    }
  }
}
console.log(pages.size+' pages, '+blocks+' JSON-LD blocks, links, AI summaries and calculator checks passed');
