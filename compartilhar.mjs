import {avatar} from './retratos.mjs'
export function destino(base, atual, dia) {
  const url = new URL(base)
  if (!dia) return url.href
  const rota = atual.hash
  if (/^#(sobre|estatisticas|semanal|mensal|anual|\d+)$/.test(rota)) url.hash = rota
  if (url.hash !== '#sobre' && /^\d{4}-\d{2}-\d{2}$/.test(dia)) url.searchParams.set('data', dia)
  const orgao = atual.searchParams.get('orgao')
  if (url.hash === '#anual' && orgao) url.searchParams.set('orgao', orgao)
  return url.href
}

function instalar(barra) {
  const botao = document.createElement('button')
  botao.className = 'compartilhar'
  botao.type = 'button'
  botao.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2"/></svg><span aria-live="polite">Compartilhar</span>'
  barra.append(botao)
  let timer
  botao.onclick = async () => {
    const base = document.querySelector('link[rel=canonical]')?.href || location.origin + location.pathname
    const url = destino(base, new URL(location.href), document.querySelector('#dia')?.value)
    if (navigator.share) {
      try {
        await navigator.share({title: document.title, url})
        return
      } catch (erro) {
        if (erro.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      const texto = botao.querySelector('span')
      texto.textContent = 'Link copiado!'
      clearTimeout(timer)
      timer = setTimeout(() => { texto.textContent = 'Compartilhar' }, 2400)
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
