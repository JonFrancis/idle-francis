const owner = 'JonFrancis';
const repo = 'idle-francis';
const timeline = document.querySelector('#timeline');
const esc = (value) => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

function classify(issue) {
  const text = `${issue.title} ${issue.body || ''}`.toLowerCase();
  if (issue.state === 'closed' || /conclu[ií]d[ao]|validada em uso real|cancelad[ao]|encerrad[ao] como substitu[ií]d[ao]/i.test(text)) return 'done';
  if (issue.number === 47 || issue.number === 48 || /em andamento|em validação|em investigaç|em curso/.test(text)) return 'active';
  return 'next';
}

function titleFor(issue) { return issue.title.replace(/^\[[^\]]+\]\s*/, '').replace(/\s+[—-]\s+(concluída|em andamento|em validação).*$/i, ''); }

function summaryFor(issue) {
  const body = (issue.body || '').replace(/\r/g, '');
  const paragraphs = body.split(/\n\s*\n/).map(p => p.replace(/^#+\s*/gm, '').trim()).filter(p => p && !p.startsWith('- [') && !p.startsWith('##'));
  const candidate = paragraphs.find(p => !/^(objetivo|pr[oó]ximo passo|escopo|crit[eé]rios)/i.test(p));
  return (candidate || body || 'Acompanhar implementação e validação.').replace(/\s+/g, ' ').slice(0, 190);
}

function detailFor(issue) { return (issue.body || 'Sem descrição adicional.').trim(); }

function render(issues) {
  const data = issues.map(issue => ({issue, state: classify(issue)})).sort((a,b) => {
    const rank = {active:0,next:1,done:2};
    return rank[a.state] - rank[b.state] || a.issue.number - b.issue.number;
  });
  document.querySelector('#total-count').textContent = data.length;
  document.querySelector('#done-count').textContent = data.filter(item => item.state === 'done').length;
  document.querySelector('#updated-at').textContent = 'Fonte: GitHub Issues';
  timeline.innerHTML = data.map(({issue,state},index) => `<article class="phase" data-state="${state}" tabindex="0" aria-expanded="false">
    <time class="phase-time">${state === 'done' ? 'FEITO' : state === 'active' ? 'AGORA' : index === 0 ? 'A SEGUIR' : 'BACKLOG'}</time>
    <span class="phase-node" aria-hidden="true"></span><div class="phase-content"><div class="phase-top"><h3>${esc(titleFor(issue))}</h3><span class="badge ${state}">${state === 'done' ? 'Concluído' : state === 'active' ? 'Em curso' : 'Próximo'}</span></div>
    <p class="phase-summary">${esc(summaryFor(issue))}</p><div class="phase-detail">${esc(detailFor(issue))}<div class="phase-meta"><a class="issue-link" href="${esc(issue.html_url)}" target="_blank" rel="noreferrer">ISSUE #${issue.number} ↗</a></div></div></div></article>`).join('');
  document.querySelectorAll('.phase').forEach(card => {
    const toggle = () => { const open = card.classList.toggle('expanded'); card.setAttribute('aria-expanded', String(open)); };
    card.addEventListener('click', event => { if (!event.target.closest('a')) toggle(); });
    card.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(); } });
  });
}

async function load() {
  const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues?state=all&per_page=100&sort=updated&direction=desc`, {headers:{Accept:'application/vnd.github+json'}});
  if (!response.ok) throw new Error(`GitHub respondeu ${response.status}`);
  const issues = (await response.json()).filter(issue => !issue.pull_request);
  render(issues);
  document.querySelector('#sync-status').textContent = `Sincronizado ${new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`;
}

load().catch(error => {
  timeline.innerHTML = `<p class="loading">Não foi possível carregar as issues agora. Confira a conexão e atualize a página.</p>`;
  document.querySelector('#sync-status').textContent = 'GitHub indisponível';
  console.error(error);
});
