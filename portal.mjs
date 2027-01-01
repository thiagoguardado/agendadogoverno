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
