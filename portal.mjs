import {brasilia} from './agenda.mjs'
// Navegação local usa base. Compartilhamentos usam o domínio público.
export const base=new URL('./',import.meta.url)
export const site='https://horapublica.com.br/'
export const api='https://horapublica.thiagoguardado.workers.dev/api/'
const amostra=new Set(["40732/1024955","14248/1022931","48778/1024856","48835/1023480","15618/1022962","48829/1021415","48470/1021233","15262/1020057","41986/1025219","48728/1024464","46227/1024888","46984/1024805","39560/1021331","48767/1026257","14309/1026244","15300/1025685"])
export function caminho(a,id){
  const chave=a+'/'+id
  return 'compromisso/'+(amostra.has(chave)?chave+'/':'?a='+a+'&id='+id)
}

export const vazio=()=>({versao:1,orgaos:[],autoridades:[]})
export function validar(dados,pessoas){
  const orgaos=new Set(Object.values(pessoas).map(p=>p.orgao_id))
  if(dados?.versao!==1 || Object.keys(dados).length!==3)throw Error()
  const selecao=vazio()
  for(const campo of ['orgaos','autoridades']){
    const lista=dados[campo]
    if(!Array.isArray(lista) || lista.length>Object.keys(pessoas).length ||
        !lista.every(i=>Number.isSafeInteger(i) && (campo==='orgaos'?orgaos.has(i):!!pessoas[i])))throw Error()
    selecao[campo]=[...new Set(lista)]
  }
  return selecao
}

const armazenamento='hora-publica:agenda:v1'
export function lerFavoritos(pessoas){
  const salvo=localStorage.getItem(armazenamento)
  return salvo?validar(JSON.parse(salvo),pessoas):vazio()
}
export function salvarFavoritos(selecao){
  if(selecao.orgaos.length+selecao.autoridades.length)localStorage.setItem(armazenamento,JSON.stringify(selecao))
  else localStorage.removeItem(armazenamento)
}

export function segue(selecao,p){
  return selecao.autoridades.includes(p.id)||selecao.orgaos.includes(p.orgao_id)
}

export function filtrar(linhas,pessoas,{de,ate,orgao,autoridade,tipo},combina=()=>true){
  return linhas.filter(([i,,inicio,,,classe,titulo])=>{
    const dia=inicio.slice(0,10)
    return (!de||dia>=de) && (!ate||dia<=ate) && (!orgao||pessoas[i]?.orgao_id===+orgao) &&
      (!autoridade||i===+autoridade) && (!tipo||tipo===classe) && combina(titulo)
  })
}

// Datas civis de Brasília. Aritmética em UTC evita depender do fuso do aparelho.
export function deslocar(dia,n){
  const d=new Date(dia+'T00:00:00Z')
  d.setUTCDate(d.getUTCDate()+n)
  return d.toISOString().slice(0,10)
}
export function periodoBusca(de,ate,hoje){
  const inicio='2022-10-09'
  if(!ate)ate=de?deslocar(de,29):hoje
  if(!de)de=deslocar(ate,-29)
  if(de<inicio)de=inicio
  if(de>ate)throw Error('A data inicial precisa vir antes da final.')
  const limite=new Date(ate+'T00:00:00Z')
  limite.setUTCMonth(limite.getUTCMonth()-2,1)
  const corte=limite.toISOString().slice(0,10)
  return {de:de<corte?corte:de,ate,anterior:de<corte?deslocar(corte,-1):null}
}

// A reserva nunca substitui outro mês nem transforma uma falha em agenda vazia.
export async function comReserva(mes,consultar){
  const id='reserva-'+mes
  try{
    const dados=await consultar()
    document.getElementById(id)?.remove()
    return dados
  }catch(erro){
    if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(mes))throw erro
    const r=await fetch(base+'indice/reserva-'+mes+'.json',{signal:AbortSignal.timeout(8000)})
    if(!r.ok)throw erro
    const dados=await r.json()
    const ultima=Object.values(dados).map(p=>p.coleta).filter(Boolean).sort().at(-1)
    if(!ultima||!Number.isFinite(Date.parse(ultima)))throw erro
    const aviso=document.getElementById(id)||document.createElement('aside')
    aviso.id=id
    aviso.className='reserva'
    aviso.setAttribute('role','status')
    aviso.textContent='Cópia de '+mes.split('-').reverse().join('/')+' · Última coleta em '+new Date(ultima).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})+' (Brasília). A agenda pode ter mudado.'
    document.querySelector('header').after(aviso)
    return dados
  }
}

// Só dados públicos. O navegador separa os ambientes pela origem.
// Um bloqueio por chave evita repetir o pedido ao abrir duas abas juntas.
const emCurso=new Map()
function reutilizar(tipo,chave,carregar){
  const nome='horapublica-v1-'+tipo
  const id=nome+'/'+chave
  if(emCurso.has(id))return emCurso.get(id)
  const duracao=tipo==='ficha'?600000:intervalo(economia(),false)
  const limite=tipo==='ficha'?60:3
  async function ler(){
    const inicio=Date.now()
    let cache
    const url=new URL('./_cache/'+id,base).href
    try{
      cache=await globalThis.caches.open(nome)
      const r=await cache.match(url)
      if(r){
        const expira=Number(r.headers.get('X-Expira'))
        if(expira>inicio&&expira<=inicio+duracao)return {dados:await r.json(),expira}
        await cache.delete(url)
      }
    }catch{} // Armazenamento bloqueado ou indisponível.
    const {dados,validade}=await carregar()
    const expira=Math.min(inicio+duracao,validade??Infinity)
    if(cache)try{
      await cache.put(url,Response.json(dados,{headers:{'X-Expira':String(expira)}}))
      const chaves=await cache.keys()
      await Promise.all(chaves.slice(0,Math.max(0,chaves.length-limite)).map(k=>cache.delete(k)))
    }catch{} // Sem espaço, a consulta continua válida nesta página.
    return {dados,expira}
  }
  async function obter(){
    let iniciou=false
    try{
      return await navigator.locks.request(id,()=>{iniciou=true;return ler()})
    }catch(erro){
      if(iniciou)throw erro
      return ler()
    }
  }
  const pedido=obter().finally(()=>emCurso.delete(id))
  emCurso.set(id,pedido)
  return pedido
}

export async function consultarFicha(chave){
  if(!/^[1-9]\d{0,8}\/[1-9]\d{0,9}$/.test(chave))throw Error()
  return reutilizar('ficha',chave,async()=>{
    const r=await fetch(api+'compromissos/'+chave+'.json',{signal:AbortSignal.timeout(12000)})
    if(!conferirLimite(r).ok)throw Error()
    const ficha=await r.json()
    if(!Array.isArray(ficha.participantes))throw Error()
    return {dados:ficha}
  })
}

// O fluxo público registra o instante da consulta, nunca a hora de abertura.
const instantaneo=0
export async function agendaPublica(mes,consultar,instante=instantaneo){
  const agora=Date.now()
  const validade=instante+300000
  if(instante<=agora&&agora<validade&&mes===brasilia(new Date(instante)).slice(0,7)){
    try{
      const r=await fetch(base+'indice/atual.json?v='+instante,{signal:AbortSignal.timeout(3500)})
      if(!r.ok)throw Error()
      const copia=await r.json()
      if(copia.instante===instante&&copia.mes===mes&&Date.now()<validade&&
         Object.keys(copia.dados).length&&Object.values(copia.dados).every(p=>Array.isArray(p.eventos)))
        return {dados:copia.dados,validade}
    }catch{} // A publicação do site e a do arquivo podem chegar em momentos diferentes.
  }
  return {dados:await consultar(mes)}
}

// O Worker devolve o próprio arquivo estático para meses encerrados.
// O CORS do arquivo só permite a origem oficial. Prévias continuam na API.
export function criarConsultaMensal(consultar,origem=base.origin,relogio=()=>new Date()){
  const recentes=new Map()
  return mes=>{
    const agora=relogio()
    const arquivo=origem===new URL(site).origin&&/^20\d\d-(0[1-9]|1[0-2])$/.test(mes)&&mes<brasilia(agora).slice(0,7)
    const salvo=recentes.get(mes)
    if(salvo&&salvo.arquivo===arquivo&&+agora<salvo.expira)return salvo.pedido
    const entrada={arquivo,expira:+agora+(arquivo?3600000:intervalo(economia(),false))}
    entrada.pedido=comReserva(mes,async()=>{
      if(!arquivo){
        const {dados,expira}=await reutilizar('agenda',mes,()=>agendaPublica(mes,consultar))
        entrada.expira=Math.min(entrada.expira,expira)
        return dados
      }
      const resposta=await fetch(new URL('../'+mes+'.json',api),{signal:AbortSignal.timeout(10000)})
      if(!resposta.ok)throw Error()
      return resposta.json()
    }).catch(erro=>{
      if(recentes.get(mes)===entrada)recentes.delete(mes)
      throw erro
    })
    recentes.delete(mes)
    if(recentes.size>=3)recentes.delete(recentes.keys().next().value)
    recentes.set(mes,entrada)
    return entrada.pedido
  }
}

// O sinal público só contém a faixa diária e os meses arquivados.
let sinal={},tentativa=0,limitadoAte=0
export function faixa(s,agora=Date.now()){
  return s?.dia===new Date(agora).toISOString().slice(0,10)&&[50,75,90].includes(s.nivel)?s.nivel:0
}
export const economia=()=>Date.now()<limitadoAte?90:faixa(sinal)
function avisoEconomia(){
  const id='economia'
  if(economia()<90){document.getElementById(id)?.remove();return}
  if(document.getElementById(id))return
  const aviso=document.createElement('aside')
  aviso.id=id
  aviso.className='reserva'
  aviso.setAttribute('role','status')
  aviso.textContent='Atualização automática pausada para economizar consultas. Confira o horário da coleta.'
  document.querySelector('header')?.after(aviso)
}
export function conferirLimite(r){
  if(r.status===429||r.status===503){
    limitadoAte=Date.now()+900000
    if(typeof document!=='undefined'&&document.createElement)avisoEconomia()
  }
  return r
}
const oficial=base.origin===new URL(site).origin
export async function atualizarFaixa(){
  if(!oficial||Date.now()-tentativa<300000)return
  tentativa=Date.now()
  try{
    const r=await fetch(new URL('../economia.json',api),{signal:AbortSignal.timeout(4000)})
    if(r.ok)sinal=await r.json()
    avisoEconomia()
  }catch{} // A ausência de métricas não impede a consulta.
}
if(typeof document!=='undefined')atualizarFaixa()

export async function indice(nome){
  // O arquivo do Pages permanece como reserva se a distribuição estática falhar.
  if(oficial&&/^(nomes-)?20\d\d-\d\d$|^a\d+$/.test(nome)){
    try{
      const r=await fetch(new URL('../indice/'+nome+'.json',api),{signal:AbortSignal.timeout(6000)})
      if(r.ok)return await r.json()
    }catch{}
  }
  const r=await fetch(base+'indice/'+nome+'.json',{signal:AbortSignal.timeout(12000)})
  if(!r.ok)throw Error()
  return r.json()
}

export async function historicoPublico(mes,id,consultar){
  if(oficial&&sinal?.meses?.includes(mes)&&mes<brasilia().slice(0,7)){
    const rota=mes+(id?'/'+id:'')
    try{
      const r=await fetch(new URL('../mudancas/'+rota+'.json',api),{signal:AbortSignal.timeout(5000)})
      if(r.ok){
        const h=await r.json()
        if(h.mes===mes&&(id?h.id===Number(id)&&Array.isArray(h.itens):h.agendas))return h
      }
    }catch{}
  }
  return consultar()
}

export function intervalo(nivel,inativo){
  return (nivel>=75||inativo?15:nivel>=50?10:5)*60000
}
