import {duracaoExtensa} from './agenda.mjs?v=seo1'
export {esc, normal, hora, tipos, conteudoFicha, datasOficiais}
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const normal = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
function hora(e) {
  if (e.diaInteiro) return 'Dia inteiro'
  const variosDias = e.fim && e.inicio.slice(0,10) !== e.fim.slice(0,10)
  const formatar = s => (variosDias ? s.slice(8,10)+'/'+s.slice(5,7)+' ' : '') + s.slice(11,16)
  return formatar(e.inicio) + (e.fim ? ' – '+formatar(e.fim) : '') + (duracaoExtensa(e) ? ' · Fora da soma (24h ou mais)' : '')
}
const tipos = {reuniao:'Reunião',audiencia:'Audiência','evento-publico':'Evento','audiencia-publica':'Audiência pública',afastamento:'Afastamento',viagem:'Viagem','viagem-scdp':'Viagem'}
export function legivel(s){
  if(!s || s!==s.toLocaleUpperCase('pt-BR')) return s
  return s.split(' ').map((palavra,i)=>{
    if(i && /^(DE|DA|DO|DAS|DOS|E|EM|PARA|COM|NA|NO)$/.test(palavra)) return palavra.toLowerCase()
    if(palavra.length<=2) return palavra
    return palavra.slice(0,1)+palavra.slice(1).toLocaleLowerCase('pt-BR')
  }).join(' ')
}

function conteudoFicha(f,icon=()=> ''){
  const bloco=(rotulo,conteudo)=>conteudo?`<div class="campo"><strong>${rotulo}</strong>${conteudo}</div>`:''
  const linha=(nome,valor)=>valor?bloco(nome,'<p>'+esc(valor)+'</p>'):''
  // Em audiências, deixe os representantes externos visíveis antes da lista da pasta.
  const pessoas=[...f.participantes].sort((a,b)=>Number(a.grupo==='Agente público')-Number(b.grupo==='Agente público'))
  const lista=pessoas.map(p=>`<div class="convidado"><b>${esc(legivel(p.nome))}</b>
    <p>${esc(p.grupo)}${p.cargo?' · '+esc(p.cargo):''}</p>
    ${p.representando?'<p>Representa '+esc(p.representando)+'</p>':''}</div>`)
  const demais=lista.length>3?`<details class="demais"><summary><span>Ver mais ${lista.length-3}</span><span>Mostrar menos</span></summary>${lista.slice(3).join('')}</details>`:''
  return linha(icon('map')+' Local',f.local)+linha('Pauta',f.pauta)+linha('Objetivos',f.objetivos.join(' · '))+
    (lista.length?bloco(icon('users-round')+' Participantes informados ('+lista.length+')',lista.slice(0,3).join('')+demais):'')+
    datasOficiais(f) ||
    '<p>Sem informações adicionais na ficha pública.</p>'
}

function datasOficiais(f){
  const datas=[f.publicado && 'Publicação na CGU em '+f.publicado,
    f.atualizado && f.atualizado!==f.publicado && 'Última atualização na CGU em '+f.atualizado].filter(Boolean)
  return datas.length?'<p class="carimbo">'+datas.map(esc).join('<br>')+'</p>':''
}

export function pesquisa(termo){
  const termos=normal(termo.trim()).split(/\s+/)
  return valor=>{
    const texto=normal(valor)
    return termos.every(t=>texto.includes(t))
  }
}

// O catálogo tem uma entrada por vínculo. A busca de órgãos reúne as sucessões.
export function buscarCadastro(lista,termo,hoje){
  const limpar=s=>normal(s).replace(/[^a-z0-9]+/g,' ').trim()
  const chave=limpar(termo)
  if(termo.trim()&&!chave)return {titulares:[],pastas:[]}
  const termos=chave.split(' ')
  const sigla=chave.replaceAll(' ','')
  const ordem=(a,b)=>a.localeCompare(b,'pt-BR')
  const combina=texto=>termos.every(t=>texto.split(' ').some(p=>p.startsWith(t)))
  const atual=p=>p.inicio<=hoje&&(!p.fim||p.fim>=hoje)
  const titulares=lista.filter(p=>combina(limpar(p.nome)))
    .sort((a,b)=>Number(atual(b))-Number(atual(a))||ordem(a.nome,b.nome)||b.inicio.localeCompare(a.inicio))
  const porId=new Map()
  for(const p of lista){
    const outro=porId.get(p.orgao_id)
    if(!outro||Number(atual(p))>Number(atual(outro))||atual(p)===atual(outro)&&p.inicio>outro.inicio)porId.set(p.orgao_id,p)
  }
  const exata=p=>limpar(p.sigla).replaceAll(' ','')===sigla
  const pastas=[...porId.values()].filter(p=>exata(p)||combina(limpar(p.orgao)))
    .sort((a,b)=>Number(exata(b))-Number(exata(a))||ordem(a.orgao,b.orgao))
  return {titulares,pastas}
}
