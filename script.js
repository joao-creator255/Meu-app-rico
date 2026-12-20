const KEY = "investcontrol_data_v1";
const defaultData = {assets:[], dividends:[], goals:[], movements:[], performanceHistory:[]};
let data = loadData();
let currentModalAction = null;

function loadData(){
  try { return {...structuredClone(defaultData), ...JSON.parse(localStorage.getItem(KEY) || "{}")}; }
  catch(e){ return JSON.parse(JSON.stringify(defaultData)); }
}
function saveData(){ recordPerformanceSnapshot(); localStorage.setItem(KEY, JSON.stringify(data)); renderAll(); }
function recordPerformanceSnapshot(){
  if(!Array.isArray(data.performanceHistory)) data.performanceHistory=[];
  const today=dateNow(), snapshot={date:today,value:totalValue(),invested:totalCost()};
  const last=data.performanceHistory[data.performanceHistory.length-1];
  if(last && last.date===today) data.performanceHistory[data.performanceHistory.length-1]=snapshot;
  else data.performanceHistory.push(snapshot);
  data.performanceHistory=data.performanceHistory.slice(-730);
}
function money(n){ return (Number(n)||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}); }
function number(n){ return Number(n)||0; }
function dateNow(){ const d=new Date(); const local=new Date(d.getTime()-d.getTimezoneOffset()*60000); return local.toISOString().slice(0,10); }
function escapeHTML(s){ return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function assetValue(a){ return number(a.quantity)*number(a.currentPrice); }
function assetCost(a){ return number(a.quantity)*number(a.averagePrice); }
function totalValue(){ return data.assets.reduce((s,a)=>s+assetValue(a),0); }
function totalCost(){ return data.assets.reduce((s,a)=>s+assetCost(a),0); }
function totalDividends(){ return data.dividends.reduce((s,d)=>s+number(d.amount),0); }

const pages = {dashboard:["Visão geral","PAINEL FINANCEIRO"],portfolio:["Carteira","SEUS INVESTIMENTOS"],dividends:["Dividendos","RENDA PASSIVA"],goals:["Metas","PLANEJAMENTO"],simulator:["Simulador","LABORATÓRIO FINANCEIRO"],history:["Movimentações","REGISTRO DA CARTEIRA"]};
function go(page){
  if(!pages[page]) return;
  document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id==="page-"+page));
  document.querySelectorAll(".nav-btn,.mobile-nav button").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  document.getElementById("page-title").textContent=pages[page][0];
  document.getElementById("page-eyebrow").textContent=pages[page][1];
  window.scrollTo({top:0,behavior:"smooth"});
}
function renderAll(){ renderDashboard(); renderPerformance(); renderAssets(); renderDividends(); renderGoals(); renderHistory(); }
function renderDashboard(){
  const total=totalValue(), invested=totalCost(), profit=total-invested, pct=invested?profit/invested*100:0;
  document.getElementById("total-value").textContent=money(total);
  document.getElementById("invested-value").textContent=money(invested);
  const pv=document.getElementById("profit-value"); pv.textContent=money(profit); pv.className="metric-value "+(profit>=0?"positive":"negative");
  document.getElementById("profit-percent").textContent=pct.toFixed(2).replace(".",",")+"% sobre o investido";
  document.getElementById("dividend-total").textContent=money(totalDividends());
  const allocation=document.getElementById("allocation-list");
  if(!data.assets.length) allocation.innerHTML='<div class="empty">Adicione seu primeiro ativo para visualizar a carteira.</div>';
  else allocation.innerHTML=data.assets.slice().sort((a,b)=>assetValue(b)-assetValue(a)).map(a=>{
    const share=total?assetValue(a)/total*100:0;
    return `<div class="allocation-row"><div class="ticker">${escapeHTML(a.ticker)}</div><div><div class="allocation-meta">${share.toFixed(1).replace(".",",")}% da carteira</div><div class="bar-track"><div class="bar-fill" style="width:${share}%"></div></div></div><div class="allocation-value">${money(assetValue(a))}</div></div>`;
  }).join("");
  const recent=[...data.movements.map(m=>({...m,kind:"mov"})),...data.dividends.map(d=>({...d,kind:"div"}))].sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,5);
  document.getElementById("recent-list").innerHTML=recent.length?recent.map(x=>`<div class="recent-item"><div><strong>${escapeHTML(x.kind==="div"?"Dividendo • "+x.ticker:x.type+" • "+x.ticker)}</strong><small>${formatDate(x.date)}</small></div><strong>${money(x.kind==="div"?x.amount:x.quantity*x.price)}</strong></div>`).join(""):'<div class="empty">Suas movimentações aparecerão aqui.</div>';  const watch=document.getElementById("dashboard-assets");
  if(watch) watch.innerHTML=data.assets.length?data.assets.map(a=>{const profit=assetValue(a)-assetCost(a),pct=assetCost(a)?profit/assetCost(a)*100:0;return `<div class="dash-asset"><div class="dash-asset-top"><div><strong>${escapeHTML(a.ticker)}</strong><small>${escapeHTML(a.name||"Ativo")}</small></div><span class="muted">${number(a.quantity).toLocaleString("pt-BR")} cotas</span></div><div class="dash-asset-value">${money(a.currentPrice)}</div><div class="dash-asset-change ${profit>=0?"quote-up":"quote-down"}">${pct>=0?"+":""}${pct.toFixed(2).replace(".",",")}% · ${money(profit)}</div></div>`}).join(""):'<div class="empty">Adicione ativos para acompanhar os preços.</div>';
}
let performancePeriod="1M";
function renderPerformance(){
  const value=totalValue(), invested=totalCost(), result=value-invested, pct=invested?result/invested*100:0;
  const valueEl=document.getElementById("performance-value"),pctEl=document.getElementById("performance-percent");
  if(!valueEl)return;
  valueEl.textContent=money(result);
  pctEl.textContent=`${pct>=0?"▲":"▼"} ${Math.abs(pct).toFixed(2).replace(".",",")}%`;
  pctEl.className="performance-percent "+(result>=0?"positive":"negative");
  const history=(data.performanceHistory||[]).slice();
  const cutoff=new Date();
  if(performancePeriod!=="ALL") cutoff.setDate(cutoff.getDate()-(performancePeriod==="1M"?30:performancePeriod==="6M"?182:365));
  const points=history.filter(x=>performancePeriod==="ALL"||new Date(x.date+"T00:00:00")>=cutoff);
  const empty=document.getElementById("performance-empty"),line=document.getElementById("performance-line"),area=document.getElementById("performance-area"),dot=document.getElementById("performance-point");
  if(points.length<2){line.setAttribute("d","");area.setAttribute("d","");dot.setAttribute("opacity","0");empty.style.display="grid";empty.textContent=history.length<2?"Seu histórico está sendo construído. A evolução aparecerá conforme novos registros diários forem salvos.":"Não há registros suficientes neste período.";}
  else{
    empty.style.display="none";dot.setAttribute("opacity","1");
    const vals=points.map(x=>Number(x.value)||0),min=Math.min(...vals),max=Math.max(...vals),span=max-min||Math.max(1,max*.02),coords=vals.map((v,i)=>({x:24+i*(852/(vals.length-1)),y:190-((v-min)/span)*160}));
    const d=coords.map((p,i)=>(i?"L":"M")+p.x.toFixed(1)+" "+p.y.toFixed(1)).join(" ");
    line.setAttribute("d",d);area.setAttribute("d",d+` L ${coords[coords.length-1].x} 210 L ${coords[0].x} 210 Z`);
    const last=coords[coords.length-1];dot.setAttribute("cx",last.x);dot.setAttribute("cy",last.y);
  }
  document.getElementById("performance-start-label").textContent=points.length?`Desde ${formatDate(points[0].date)}`:"Acompanhamento iniciado hoje";
  document.getElementById("performance-end-label").textContent=points.length?`Atualizado em ${formatDate(points[points.length-1].date)}`:"Aguardando histórico";
}
function renderAssets(){
  const q=(document.getElementById("asset-search")?.value||"").toLowerCase();
  const list=data.assets.filter(a=>(a.ticker+" "+a.name).toLowerCase().includes(q));
  document.getElementById("asset-count").textContent=`${data.assets.length} ativo(s)`;
  document.getElementById("asset-table").innerHTML=list.length?list.map(a=>{
    const p=assetValue(a)-assetCost(a);
    return `<tr><td><span class="asset-name">${escapeHTML(a.ticker)}</span><span class="asset-sub">${escapeHTML(a.name||"")}</span></td><td>${number(a.quantity).toLocaleString("pt-BR")}</td><td>${money(a.currentPrice)}</td><td>${money(a.averagePrice)}</td><td>${money(assetValue(a))}</td><td class="${p>=0?"positive":"negative"}">${money(p)}</td><td><button class="table-action" data-edit-asset="${a.id}" title="Editar">✎</button><button class="table-action" data-delete-asset="${a.id}" title="Excluir">×</button></td></tr>`;
  }).join(""):'<tr><td colspan="7" class="empty">Nenhum ativo cadastrado. Use “Novo ativo” para começar.</td></tr>';
}
function renderDividends(){
  document.getElementById("div-total-page").textContent=money(totalDividends());
  document.getElementById("div-count").textContent=data.dividends.length;
  document.getElementById("dividend-table").innerHTML=data.dividends.length?data.dividends.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(d=>`<tr><td>${formatDate(d.date)}</td><td><span class="asset-name">${escapeHTML(d.ticker)}</span></td><td>${escapeHTML(d.type||"Dividendo")}</td><td class="gold-text">${money(d.amount)}</td><td>${escapeHTML(d.note||"—")}</td><td><button class="table-action" data-delete-div="${d.id}">×</button></td></tr>`).join(""):'<tr><td colspan="6" class="empty">Nenhum provento registrado.</td></tr>';
}
function renderGoals(){
  document.getElementById("goal-list").innerHTML=data.goals.length?data.goals.map(g=>{
    const pct=g.target?Math.min(100,g.current/g.target*100):0;
    return `<article class="goal-card"><span class="eyebrow gold">META FINANCEIRA</span><h3>${escapeHTML(g.name)}</h3><div class="goal-numbers"><span>${money(g.current)} de ${money(g.target)}</span><b class="goal-percent">${pct.toFixed(1).replace(".",",")}%</b></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div><div class="goal-numbers"><span>${g.deadline?("Prazo: "+formatDate(g.deadline)):"Sem prazo definido"}</span><button class="text-btn" data-edit-goal="${g.id}">Editar</button><button class="table-action" data-delete-goal="${g.id}">×</button></div></article>`;
  }).join(""):'<div class="empty">Você ainda não criou metas.</div>';
}
function renderHistory(){
  document.getElementById("history-table").innerHTML=data.movements.length?data.movements.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(m=>`<tr><td>${formatDate(m.date)}</td><td>${escapeHTML(m.type)}</td><td class="asset-name">${escapeHTML(m.ticker)}</td><td>${number(m.quantity)}</td><td>${money(m.price)}</td><td>${money(m.quantity*m.price)}</td><td><button class="table-action" data-delete-movement="${m.id}">×</button></td></tr>`).join(""):'<tr><td colspan="7" class="empty">Nenhuma movimentação registrada.</td></tr>';
}
function formatDate(d){ if(!d)return "—"; const p=d.split("-"); return p.length===3?`${p[2]}/${p[1]}/${p[0]}`:d; }

const modal=document.getElementById("modal"), fields=document.getElementById("modal-fields");
function openModal(title,fieldHTML,onSave){
  document.getElementById("modal-title").textContent=title; fields.innerHTML=fieldHTML; currentModalAction=onSave; modal.showModal();
}
function field(label,name,type="text",value="",extra=""){return `<label>${label}<input name="${name}" type="${type}" value="${escapeHTML(value)}" ${extra} required></label>`;}
function selectField(label,name,options,value=""){return `<label>${label}<select name="${name}" required>${options.map(o=>`<option value="${escapeHTML(o)}" ${o===value?"selected":""}>${escapeHTML(o)}</option>`).join("")}</select></label>`;}
function assetModal(asset=null){
  const a=asset||{};
  openModal(asset?"Editar ativo":"Adicionar ativo",
    field("Ticker / código","ticker","text",a.ticker||"","maxlength='15'")+
    field("Nome do ativo","name","text",a.name||"","")+
    field("Quantidade de cotas / ações","quantity","number",a.quantity??"","min='0' step='0.0001'")+
    field("Preço médio (R$)","averagePrice","number",a.averagePrice??"","min='0' step='0.0001'")+
    field("Preço atual (R$)","currentPrice","number",a.currentPrice??"","min='0' step='0.0001'")+
    '<p class="hint">O app tenta atualizar automaticamente pela Brapi. Você também pode corrigir o preço manualmente se necessário.</p>',
    f=>{const obj={id:a.id||crypto.randomUUID(),ticker:f.ticker.trim().toUpperCase(),name:f.name.trim(),quantity:number(f.quantity),averagePrice:number(f.averagePrice),currentPrice:number(f.currentPrice)};if(asset)data.assets=data.assets.map(x=>x.id===a.id?obj:x);else data.assets.push(obj);saveData();});
}
function dividendModal(){
  const tickers=data.assets.map(a=>a.ticker);
  openModal("Registrar dividendo",selectField("Ativo","ticker",tickers.length?tickers:["OUTRO"])+field("Data do recebimento","date","date",dateNow())+field("Valor recebido (R$)","amount","number","","min='0.01' step='0.01'")+selectField("Tipo","type",["Dividendo","Rendimento","Juros sobre capital próprio","Outro"],"Dividendo")+field("Observação (opcional)","note","text",""),
  f=>{data.dividends.push({id:crypto.randomUUID(),...f,amount:number(f.amount)});saveData();});
}
function goalModal(goal=null){
  const g=goal||{};
  openModal(goal?"Editar meta":"Nova meta",field("Nome da meta","name","text",g.name||"")+field("Valor desejado (R$)","target","number",g.target??"","min='0.01' step='0.01'")+field("Valor já acumulado (R$)","current","number",g.current??"0","min='0' step='0.01'")+field("Prazo (opcional)","deadline","date",g.deadline||""),
  f=>{const obj={id:g.id||crypto.randomUUID(),...f,target:number(f.target),current:number(f.current)};if(goal)data.goals=data.goals.map(x=>x.id===g.id?obj:x);else data.goals.push(obj);saveData();});
}
function movementModal(){
  const tickers=data.assets.map(a=>a.ticker);
  openModal("Nova movimentação",selectField("Tipo","type",["Compra","Venda","Ajuste de quantidade"])+selectField("Ativo","ticker",tickers.length?tickers:["OUTRO"])+field("Data","date","date",dateNow())+field("Quantidade","quantity","number","","min='0.0001' step='0.0001'")+field("Preço por unidade (R$)","price","number","","min='0' step='0.0001'"),
  f=>{const m={id:crypto.randomUUID(),...f,quantity:number(f.quantity),price:number(f.price)};data.movements.push(m);const a=data.assets.find(x=>x.ticker===m.ticker);if(a){if(m.type==="Compra"){const oldCost=assetCost(a),newQty=a.quantity+m.quantity;a.averagePrice=newQty?(oldCost+m.quantity*m.price)/newQty:a.averagePrice;a.quantity=newQty;a.currentPrice=m.price;}else if(m.type==="Venda"){a.quantity=Math.max(0,a.quantity-m.quantity);}else{a.quantity=m.quantity;}}saveData();});
}
document.getElementById("modal-form").addEventListener("submit",e=>{e.preventDefault();if(!currentModalAction)return;const f=Object.fromEntries(new FormData(e.currentTarget).entries());try{currentModalAction(f);modal.close();}catch(err){alert("Não foi possível salvar: "+err.message);}});
document.getElementById("cancel-modal").addEventListener("click",()=>modal.close());
document.getElementById("add-asset-btn").addEventListener("click",()=>assetModal());
document.getElementById("add-dividend-btn").addEventListener("click",()=>dividendModal());
document.getElementById("add-goal-btn").addEventListener("click",()=>goalModal());
document.getElementById("add-movement-btn").addEventListener("click",()=>movementModal());
document.getElementById("asset-search").addEventListener("input",renderAssets);
document.getElementById("run-sim").addEventListener("click",()=>{
  const initial=Math.max(0,number(document.getElementById("sim-initial").value)), monthly=Math.max(0,number(document.getElementById("sim-monthly").value));
  const annual=number(document.getElementById("sim-rate").value)/100, years=Math.max(1,Math.min(60,number(document.getElementById("sim-years").value)));
  const r=Math.pow(1+annual,1/12)-1, months=years*12; let balance=initial;
  for(let i=0;i<months;i++) balance=balance*(1+r)+monthly;
  const contributed=initial+monthly*months;
  document.getElementById("sim-total").textContent=money(balance);
  document.getElementById("sim-contributed").textContent=money(contributed);
  document.getElementById("sim-earnings").textContent=money(balance-contributed);
});
function calculateDividendPlan(){
  const target=Math.max(0,number(document.getElementById("div-target").value));
  const perShare=Math.max(0,number(document.getElementById("div-per-share").value));
  const price=Math.max(0,number(document.getElementById("div-share-price").value));
  const qty=perShare>0?Math.ceil(target/perShare):0;
  const capital=qty*price;
  document.getElementById("div-needed-qty").textContent=qty.toLocaleString("pt-BR");
  document.getElementById("div-needed-capital").textContent=money(capital);
  document.getElementById("div-estimated-income").textContent=money(qty*perShare);
  document.getElementById("div-needed-caption").textContent=perShare>0?"ações/cotas (arredondado para cima)":"Informe um provento médio maior que zero";
}
["div-target","div-per-share","div-share-price"].forEach(id=>document.getElementById(id).addEventListener("input",calculateDividendPlan));
document.getElementById("navigation").addEventListener("click",e=>{const b=e.target.closest("[data-page]");if(b)go(b.dataset.page);});
document.body.addEventListener("click",e=>{
  const goBtn=e.target.closest("[data-go]");if(goBtn)go(goBtn.dataset.go);
  const edit=e.target.closest("[data-edit-asset]");if(edit){const a=data.assets.find(x=>x.id===edit.dataset.editAsset);if(a)assetModal(a);}
  const del=e.target.closest("[data-delete-asset]");if(del&&confirm("Excluir este ativo e manter o histórico?")){data.assets=data.assets.filter(x=>x.id!==del.dataset.deleteAsset);saveData();}
  const dd=e.target.closest("[data-delete-div]");if(dd&&confirm("Excluir este lançamento de provento?")){data.dividends=data.dividends.filter(x=>x.id!==dd.dataset.deleteDiv);saveData();}
  const dg=e.target.closest("[data-delete-goal]");if(dg&&confirm("Excluir esta meta?")){data.goals=data.goals.filter(x=>x.id!==dg.dataset.deleteGoal);saveData();}
  const eg=e.target.closest("[data-edit-goal]");if(eg){const g=data.goals.find(x=>x.id===eg.dataset.editGoal);if(g)goalModal(g);}
  const dm=e.target.closest("[data-delete-movement]");if(dm&&confirm("Excluir esta movimentação? Atenção: o saldo do ativo não será recalculado automaticamente.")){data.movements=data.movements.filter(x=>x.id!==dm.dataset.deleteMovement);saveData();}
});
document.getElementById("performance-periods").addEventListener("click",e=>{const b=e.target.closest("[data-period]");if(!b)return;performancePeriod=b.dataset.period;document.querySelectorAll("#performance-periods button").forEach(x=>x.classList.toggle("active",x===b));renderPerformance();});
document.getElementById("backup-btn").addEventListener("click",exportBackup);
function exportBackup(){
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="investcontrol-backup.json";a.click();URL.revokeObjectURL(url);
}
document.getElementById("backup-btn").addEventListener("contextmenu",e=>{e.preventDefault();document.getElementById("import-file").click();});
document.getElementById("import-file").addEventListener("change",e=>{
  const file=e.target.files[0];if(!file)return;const reader=new FileReader();
  reader.onload=()=>{try{const incoming=JSON.parse(reader.result);if(!incoming||!Array.isArray(incoming.assets)||!Array.isArray(incoming.dividends)||!Array.isArray(incoming.goals)||!Array.isArray(incoming.movements))throw new Error("Formato inválido");if(confirm("Importar backup e substituir os dados atuais?")){data=incoming;saveData();alert("Backup importado!");}}catch(err){alert("Não foi possível importar esse arquivo.");}e.target.value="";};reader.readAsText(file);
});
function addMobileNav(){
  const nav=document.createElement("div");nav.className="mobile-nav";
  nav.innerHTML=`<button data-page="dashboard" class="active"><b>▦</b>Início</button><button data-page="portfolio"><b>◈</b>Carteira</button><button data-page="dividends"><b>◇</b>Renda</button><button class="mobile-more-toggle" type="button" aria-expanded="false"><b>•••</b>Mais</button><div class="mobile-more-menu" hidden><button data-page="goals">◎ Metas</button><button data-page="simulator">⌁ Simulador</button><button data-page="history">↗ Histórico</button></div>`;
  document.body.appendChild(nav);
  nav.addEventListener("click",e=>{const more=e.target.closest(".mobile-more-toggle");if(more){const menu=nav.querySelector(".mobile-more-menu");menu.hidden=!menu.hidden;more.setAttribute("aria-expanded",String(!menu.hidden));return;}const b=e.target.closest("[data-page]");if(b){go(b.dataset.page);nav.querySelector(".mobile-more-menu").hidden=true;nav.querySelector(".mobile-more-toggle").setAttribute("aria-expanded","false");}});
}
// Cotações: busca preços disponíveis na Brapi. A disponibilidade pode variar por ativo/plano.
let quoteBusy=false;
function quoteDateLabel(){const d=data.quoteUpdatedAt?new Date(data.quoteUpdatedAt):null;return d?new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short"}).format(d):"Ainda sem atualização";}
async function refreshQuotes(){
  if(quoteBusy)return; if(!data.assets.length){const st=document.getElementById("quote-status");if(st)st.textContent="Cadastre ativos para consultar preços";return;}
  quoteBusy=true;const btn=document.getElementById("refresh-quotes");if(btn){btn.disabled=true;btn.textContent="Atualizando…";}
  const status=document.getElementById("quote-status");if(status)status.textContent="Consultando cotações…";
  let ok=0,failed=[];
  await Promise.all(data.assets.map(async a=>{
    try{
      const response=await fetch(`https://brapi.dev/api/quote/${encodeURIComponent(a.ticker)}?range=1d&interval=1d`,{headers:{Accept:"application/json"}});
      if(!response.ok)throw new Error("Cotação indisponível");
      const json=await response.json(),result=json.results?.[0],price=Number(result?.regularMarketPrice??result?.regularMarketPriceRaw);
      if(!Number.isFinite(price)||price<=0)throw new Error("Preço não retornado");
      a.currentPrice=price;a.quoteChange=Number(result.regularMarketChangePercent)||0;a.quoteAt=result.regularMarketTime?new Date(result.regularMarketTime*1000).toISOString():new Date().toISOString();ok++;
    }catch(e){failed.push(a.ticker);}
  }));
  if(ok){data.quoteUpdatedAt=new Date().toISOString();recordPerformanceSnapshot();localStorage.setItem(KEY,JSON.stringify(data));renderAll();}
  if(status)status.textContent=ok?`${ok} de ${data.assets.length} ativo(s) atualizado(s)`:"Não foi possível obter cotações agora";
  const updated=document.getElementById("quote-updated");if(updated)updated.textContent=ok?`Última consulta: ${quoteDateLabel()}${failed.length?` · sem preço: ${failed.join(", ")}`:""}`:"Confira a conexão ou tente novamente mais tarde. Preços manuais continuam disponíveis.";
  if(btn){btn.disabled=false;btn.textContent="↻ Atualizar cotações";}quoteBusy=false;
}
const quoteButton=document.getElementById("refresh-quotes");if(quoteButton)quoteButton.addEventListener("click",refreshQuotes);

document.getElementById("today").textContent=new Intl.DateTimeFormat("pt-BR",{dateStyle:"medium"}).format(new Date());
recordPerformanceSnapshot();localStorage.setItem(KEY,JSON.stringify(data));addMobileNav();renderAll();
document.getElementById("run-sim").click();
calculateDividendPlan();
if(data.assets.length && (!data.quoteUpdatedAt || Date.now()-new Date(data.quoteUpdatedAt).getTime()>5*60*1000)) setTimeout(()=>refreshQuotes(),900);
setInterval(()=>{if(data.assets.length && !document.hidden)refreshQuotes();},5*60*1000);
console.log("InvestControl pronto.");


// Recursos de aplicativo instalável (PWA) e experiência mobile.
let installPrompt=null;
const installButton=document.getElementById("install-app");
window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault(); installPrompt=event; if(installButton)installButton.hidden=false;
});
if(installButton)installButton.addEventListener("click",async()=>{
  if(!installPrompt){
    alert("Para adicionar à tela inicial, abra o menu do navegador e escolha ‘Instalar app’ ou ‘Adicionar à tela inicial’. ");
    return;
  }
  installPrompt.prompt();
  await installPrompt.userChoice; installPrompt=null; installButton.hidden=true;
});
window.addEventListener("appinstalled",()=>{if(installButton)installButton.hidden=true;});
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}));
}


