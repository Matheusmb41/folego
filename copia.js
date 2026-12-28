/* A cópia dos dados numa página só: abre em qualquer navegador, sem internet e sem o Claude. Os dados completos vão no fim dela, em
   <script id="dados">, e é de lá que o Claude repõe tudo se o app for apagado. Usa as contas de regras.js. */
if (typeof module !== 'undefined') Object.assign(globalThis, require('./regras.js'));

/* d: { config, treinos, corridas, recados, mudancas, semanas, dias }, cada item com o seu id. imagens: { id: endereço da imagem } */
function paginaCopia(d, imagens, dia) {
  const x = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const g = d.config, porData = (a, b) => a.data < b.data ? -1 : 1, um = (n, s, p) => `${n} ${n === 1 ? s : p}`, inteira = s => `${dataLonga(s)} de ${s.slice(0, 4)}`;
  const treinos = [...d.treinos].sort(porData), corridas = [...d.corridas].sort(porData), nomeDe = k => treinos.find(t => t.id === k.treinoId)?.titulo || k.titulo || 'Corrida extra';
  const corrida = k => `<article>${imagens[k.imagem] ? `<img src="${x(imagens[k.imagem])}" alt="Imagem da corrida">` : ''}<div><h3>${x(nomeDe(k))}</h3><p>${cap(dataCurta(k.data))} de ${k.data.slice(0, 4)}</p>
<p class="n">${k.km ? `${fmtKm(k.km, 2)} km` : 'Km na imagem'}${k.seg ? `, ${fmtTempo(k.seg)}` : ''}${ritmoDe(k) ? `, ${fmtRitmo(ritmoDe(k))} por km` : ''}</p>
<p>${SENT[k.sentimento] || 'Sem resposta'}. ${k.dor ? `Dor ${FORCA[k.dor.forca] || ''}${k.dor.onde ? `: ${x(k.dor.onde)}` : ''}.` : 'Sem dor.'}${k.nota ? ` ${x(k.nota)}` : ''}</p>
${k.avaliacao ? `<p><b>Avaliação do Claude.</b> ${x(k.avaliacao.texto)} ${x(k.avaliacao.plano)}</p>${k.avaliacao.pontos?.length ? `<ul>${k.avaliacao.pontos.map(p => `<li>${p.ok ? '' : 'Atenção: '}${x(p.texto)}</li>`).join('')}</ul>` : ''}` : '<p>Falta avaliação do Claude.</p>'}</div></article>`;
  const linha = t => `<tr><td>${dataMini(t.data)}</td><td><i class="${x(t.tipo)}"></i>${x(t.titulo)}</td><td>${fmtKm(t.km)} km</td><td>${{ feito: 'Feito', perdido: `Perdido${t.motivo ? `: ${x(t.motivo.toLowerCase())}` : ''}` }[t.status] || ''}</td></tr>`;
  const semana = n => {
    const dias = diasSemana({ cfg: g }, n), daqui = treinos.filter(t => dias.includes(t.data)), rev = d.semanas.find(s => s.id === String(n))?.revisao;
    return !daqui.length && !rev ? '' : `<h3>Semana ${n}, ${intervalo(dias[0], dias[6])}: ${fmtKm(somaKm(daqui))} km</h3><table>${daqui.map(linha).join('')}</table>${rev ? `<p><b>Revisão do Claude.</b> ${x(rev)}</p>` : ''}`;
  };
  const textos = (titulo, l) => !l.length ? '' : `<section><h2>${titulo}</h2><ul>${[...l].sort((a, b) => a.em < b.em ? 1 : -1).map(m => `<li>${dataMini(iso(new Date(m.em)))}: ${x(m.texto)}${m.aberto ? ' (em aberto)' : ''}</li>`).join('')}</ul></section>`;
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fôlego, cópia de ${inteira(dia)}</title>
<style>
body{margin:0;background:#eeefec;color:#15171a;font:16px/1.5 Barlow,"Helvetica Neue",Arial,sans-serif}
header{background:#24272c;color:#fff;padding:28px 0}header,main{padding-inline:max(16px,calc((100% - 820px)/2))}
h1{font-size:30px;line-height:1.15;margin:4px 0 8px}h2{font-size:23px;margin:34px 0 10px}h3{font-size:17px;margin:22px 0 6px}p{margin:4px 0}ul{margin:6px 0;padding-left:20px}
article{display:flex;flex-wrap:wrap;gap:16px;background:#fff;border-radius:12px;padding:16px;margin:12px 0}article div{flex:1 1 300px}article h3{margin:0}article img{width:180px;align-self:start;border-radius:8px}
.n{font-size:21px;font-weight:600}table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden}td{padding:8px 12px;border-top:1px solid #d9dbd6;vertical-align:top}tr:first-child td{border-top:0}td:nth-child(3){text-align:right;white-space:nowrap}
i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:8px;background:#24272c}.leve{background:#1b74b8}.forte{background:#c8382a}.longo{background:#7a4fb5}main{padding-bottom:40px}
</style></head><body>
<header><p>Fôlego</p><h1>Cópia de ${inteira(dia)}</h1><p>${g ? `${x(g.prova.nome)}, ${inteira(g.prova.data)}${g.prova.metaSeg ? `. Meta: ${fmtMeta(g.prova.metaSeg)}` : ''}.<br>${um(treinos.length, 'treino', 'treinos')} no plano, ${fmtKm(somaKm(treinos))} km. ` : ''}${um(corridas.length, 'corrida', 'corridas')}, ${fmtKm(somaKm(corridas))} km.</p></header>
<main>${corridas.length ? `<section><h2>Corridas</h2>${corridas.reverse().map(corrida).join('')}</section>` : ''}
${g ? `<section><h2>Plano</h2>${Array.from({ length: g.semanas }, (_, i) => semana(i + 1)).join('')}</section>` : ''}
${textos('O que mudou no plano', d.mudancas)}${textos('Avisos ao Claude', d.recados)}</main>
<script type="application/json" id="dados">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>
</body></html>
`;
}
if (typeof module !== 'undefined') module.exports = { paginaCopia };
