import {base,site,rotaAtual,enderecoRota} from './portal.mjs?v=seo1'
import {rotaPerfil} from './agenda.mjs?v=seo1'
import {avatar} from './retratos.mjs'
export function paginaPublica(raiz, caminho, dominio=site){
  const rota=caminho.slice(raiz.length)
  return caminho.startsWith(raiz)&&rota.startsWith('arquivo/') ? dominio+rota : dominio
}
export function destino(base, atual, dia, fixarDia=false) {
  const url = new URL(base)
  if (!dia) return url.href
  const rota = atual.hash
  const perfil=rotaPerfil(rota)
  if (perfil||/^#(sobre|estatisticas|semanal|mensal|anual|\d+)$/.test(rota)) url.hash = rota
  const estatisticas=perfil?.periodo||/^#(estatisticas|semanal|mensal|anual)$/.test(rota)
  if ((estatisticas || (fixarDia && rota!=='#sobre')) && /^\d{4}-\d{2}-\d{2}$/.test(dia)) url.searchParams.set('data', dia)
  const orgao = atual.searchParams.get('orgao')
  if (url.hash === '#anual' && orgao) url.searchParams.set('orgao', orgao)
  if(url.hash==='#anual'&&!orgao&&atual.searchParams.get('visao')==='orgaos')url.searchParams.set('visao','orgaos')
  if(perfil||rota==='#estatisticas')return enderecoRota(rota.slice(1),url.searchParams.get('data'),base)
  return url.href
}

function instalar(barra) {
  if(!barra)return
  const botao = document.createElement('button')
  botao.className = 'compartilhar'
  botao.type = 'button'
  botao.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2"/></svg><span aria-live="polite">Compartilhar</span>'
  barra.append(botao)
  const dialogo=document.querySelector('#envio')
  const enviar=compartilhar(botao)
  if(dialogo){
    dialogo.querySelector('[aria-label="Fechar"]').onclick=()=>dialogo.close()
    dialogo.onclick=e=>{if(e.target===dialogo)dialogo.close()}
    for(const id of ['linkDia','linkAtual']){
      document.getElementById(id).onclick=()=>{
        dialogo.close()
        enviar(id==='linkDia')
      }
    }
  }
  botao.onclick=()=>{
    if(dialogo&&(!rotaAtual()||rotaAtual()==='#inicio'||rotaPerfil(rotaAtual())?.periodo===''))dialogo.showModal()
    else enviar(false)
  }
}

function compartilhar(botao){
  const texto=botao.querySelector('span')
  const original=texto.textContent
  let timer
  return async fixarDia => {
    const pagina = paginaPublica(base.pathname,location.pathname)
    const atual=new URL(location.href)
    atual.hash=rotaAtual()
    const url = destino(pagina, atual, document.querySelector('#dia')?.value,fixarDia)
    if (navigator.share) {
      try {
        const semData=!new URL(url).searchParams.has('data') && document.querySelector('#dia')
        const title=semData ? (rotaPerfil(rotaAtual())?document.querySelector('#titulo').textContent+' · Hora Pública':'Hora Pública') : document.title
        await navigator.share({title,url})
        return
      } catch (erro) {
        if (erro.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      texto.textContent = 'Link copiado!'
      texto.classList.add('copiado')
      clearTimeout(timer)
      timer = setTimeout(() => {
        texto.textContent = original
        texto.classList.remove('copiado')
      }, 2400)
    } catch {
      window.prompt('Copie o link para compartilhar', url)
    }
  }
}
if (typeof document !== 'undefined') instalar(document.querySelector('.barra-titulo'))

// O arquivo continua navegável em HTML quando JavaScript está desativado.
if(typeof document!=='undefined' && document.querySelector('.acervo')){
  const inserir=(el,id)=>{
    if(!el)return
    const svg=avatar(id,el.dataset.sigla)
    el.insertAdjacentHTML('afterbegin',`<span class="avatar">${svg}</span>`)
  }
  const pessoa=location.pathname.match(/\/arquivo\/titular\/(\d+)\//)
  if(pessoa) inserir(document.querySelector('.acervo article'),pessoa[1])
  for(const a of document.querySelectorAll('.acervo li a[href*="/arquivo/titular/"]')){
    const id=a.pathname.match(/\/titular\/(\d+)\//)?.[1]
    if(id) inserir(a.parentElement,id)
  }
}
