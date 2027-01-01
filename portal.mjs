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
