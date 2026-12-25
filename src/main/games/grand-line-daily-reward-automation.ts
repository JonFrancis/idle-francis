export function grandLineDailyRewardClaimScript(): string {
  return `(async () => {
    const key = "idle-francis:grandline:daily-reward:last-attempt:v1";
    const parts = new Intl.DateTimeFormat("en-CA", {timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
    const get = (type) => parts.find((p) => p.type === type)?.value || "";
    const today = get("year")+"-"+get("month")+"-"+get("day");
    if (location.origin !== "https://grandline.idleverse.online" || !location.pathname.startsWith("/play")) return "failed:not-ready";
    const norm = (x) => String(x?.innerText || x?.textContent || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/\\s+/g," ").trim().toLowerCase();
    const visible = (e) => { if(!e || e.hidden || e.disabled) return false; const r=e.getBoundingClientRect(),s=getComputedStyle(e); return e.getClientRects().length>0&&r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden"&&s.opacity!=="0"; };
    const all = (root, selector) => {try{return [...root.querySelectorAll(selector)]}catch{return []}};
    const wait = async (find, count=60) => {for(let i=0;i<count;i++){const x=find();if(x)return x;await new Promise(r=>setTimeout(r,150));}return null;};
    const btns = () => all(document,"button,[role=button],a[href],[tabindex]").filter(visible);
    try { if(localStorage.getItem(key)===today) return "already-claimed"; } catch { return "failed:storage"; }
    let modal = all(document,".gla-rota-r").find(visible);
    if(!modal){
      let daily = btns().find(e=>norm(e)==="recompensa diaria");
      if(!daily){ const menu=btns().find(e=>norm(e)==="todas as abas"); if(menu){menu.click(); await wait(()=>btns().find(e=>norm(e)==="recompensa diaria")); daily=btns().find(e=>norm(e)==="recompensa diaria");} }
      if(daily){ daily.click(); await new Promise(r=>setTimeout(r,450)); }
      const route = await wait(()=>all(document,".gla-rota").find(visible));
      if(!route) return "failed:daily-tab-unavailable";
      const card=all(route,".gla-rota-d").find(e=>String(e.dataset?.d||"")&&String(e.className).split(/\\s+/).includes("hoje"));
      if(card && String(card.className).split(/\\s+/).includes("resgatado")) return "already-claimed";
      const open=all(route,"button,[role=button],a[href],[tabindex]").filter(visible).filter(e=>/^abrir\\s*[·:-]?\\s*dia\\s+\\d+$/i.test(norm(e)));
      if(open.length!==1) return open.length===0?"failed:daily-button-unavailable":"failed:multiple-daily-buttons";
      open[0].click();
      modal=await wait(()=>all(document,".gla-rota-r").find(visible));
      if(!modal) return "failed:reward-modal-not-opened";
    }
    const title=all(modal,".gla-rota-r-titulo").find(visible);
    if(!title||!norm(title).includes("bau do dia")) return "failed:unexpected-reward";
    let tiles=all(modal,".gla-rota-r-tile").filter(visible);
    if(!tiles.length){const chest=all(modal,".gla-rota-r-bau").find(visible);if(!chest)return "failed:chest-unavailable";chest.click();tiles=await wait(()=>all(modal,".gla-rota-r-tile").filter(visible).length?all(modal,".gla-rota-r-tile").filter(visible):null);}
    if(!tiles?.length) return "failed:reward-not-revealed";
    const fragment=tiles.some(t=>t.dataset?.k==="fragmentos"||norm(t).includes("fragmento"));
    const berry=tiles.some(t=>t.dataset?.k==="berries");
    const actions=all(modal,".gla-rota-r-acoes").filter(visible).flatMap(a=>all(a,".gla-rota-btn").filter(visible));
    if(fragment){
      const choose=actions.find(a=>norm(a)==="escolher quem recebe");
      if(!choose) return "failed:recipient-choice-unavailable";
      choose.click();
      const later=await wait(()=>btns().find(e=>norm(e)==="escolher depois"));
      if(!later) return "failed:defer-choice-unavailable";
      later.click();
      const confirmed=await wait(()=>norm(document.body).includes("guardado na mochila")||all(document,".gla-rota-d").some(e=>String(e.className).split(/\\s+/).includes("resgatado")));
      if(!confirmed) return "failed:claim-not-confirmed";
      try{localStorage.setItem(key,today)}catch{}
      return "claimed";
    }
    if(!berry||actions.length!==1||norm(actions[0])!=="coletar") return "failed:unexpected-reward-or-action";
    actions[0].click();
    const confirmed=await wait(()=>!all(document,".gla-rota-r").some(visible)||all(document,".gla-rota-d").some(e=>String(e.className).split(/\\s+/).includes("resgatado")));
    if(!confirmed) return "failed:claim-not-confirmed";
    try{localStorage.setItem(key,today)}catch{}
    return "claimed";
  })()`;
}
