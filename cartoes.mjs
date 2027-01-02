import {site,base} from './portal.mjs?v=seo1'
import {avatar} from './retratos.mjs'
import {diaSemana,tracos,tempo,numero,brasilia,semana,duracaoExtensa} from './agenda.mjs?v=seo1'

export {semana}
const dataBR=s=>s.split('-').reverse().join('/')
const curta=s=>dataBR(s).slice(0,5)
const quantidade=n=>numero(n)+(n===1?' compromisso':' compromissos')
const titulo=e=>e.titulo.replace(/^(Reunião|Evento|Audiência)\s+-\s+/i,'').trim() || e.titulo || 'Compromisso'
const dominio=new URL(site).hostname
export function dadosImagem(imagem,podeEnviar,url){
  const files=[imagem]
  const comLegenda={files,text:'Hora Pública\n'+(url||new URL(site).origin)}
  if(podeEnviar(comLegenda))return comLegenda
  return podeEnviar({files})?{files}:null
}
const link=(id,dia)=>base+'?data='+dia+'#'+id
export const nomeImagem=sigla=>'Hora Pública - '+sigla.replaceAll('/','-')+'.png'

// Janela cronológica. Perto do fim do dia, completar com os itens anteriores.
export function recorte(compromissos,data,agora,limite=3){
  const hoje=agora.slice(0,10)
  const horario=e=>!e.diaInteiro && !duracaoExtensa(e)
  let inicio=0
  if(data<hoje) inicio=compromissos.length
  if(data===hoje){
    inicio=compromissos.findIndex(e=>horario(e) && e.inicio<=agora && agora<e.fim)
    if(inicio<0) inicio=compromissos.findIndex(e=>horario(e) && e.inicio>=agora)
    if(inicio<0) inicio=compromissos.length
  }
  const antes=Math.max(0,Math.min(inicio,compromissos.length-limite))
  const eventos=compromissos.slice(antes,antes+limite)
  return {eventos,antes,depois:compromissos.length-antes-eventos.length}
}

async function imagem(src){
  const img=new Image()
  img.src=new URL(src,import.meta.url).href
  await img.decode()
  return img
}

function desenhar({comparacao,p,data,periodo,dias,total,minutos,eventos,hora,destaque,grafico,antes,depois,gerado},marca,rosto){
  const canvas=document.createElement('canvas')
  const c=canvas.getContext('2d')
  const azul='#103746', verde='#007965', cinza='#496774'
  // Medir primeiro e pintar uma única vez na altura final.
  const pintura=[]
  function caixa(x,y,w,h,cor,r=0){
    pintura.push(()=>{
      c.fillStyle=cor
      c.beginPath()
      if(r && c.roundRect)c.roundRect(x,y,w,h,r)
      else c.rect(x,y,w,h)
      c.fill()
    })
  }
  function texto(s,x,y,tam,cor=azul,peso=700,fonte='DM',max=960){
    const alinhamento=c.textAlign
    pintura.push(()=>{
      c.textAlign=alinhamento
      c.fillStyle=cor
      c.font=peso+' '+tam+'px '+fonte
      c.fillText(s,x,y,max)
    })
  }
  function linhas(s,x,y,w,tam,max,cor=azul,peso=700,fonte='DM'){
    c.font=peso+' '+tam+'px '+fonte
    let linha='', i=0
    for(const palavra of s.trim().split(/\s+/)){
      const proxima=linha?linha+' '+palavra:palavra
      if(c.measureText(proxima).width>w && linha){
        if(i===max-1){linha+='…';break}
        texto(linha,x,y+i*tam*1.18,tam,cor,peso,fonte,w)
        linha=palavra
        i++
      }else linha=proxima
    }
    const base=y+i*tam*1.18
    texto(linha,x,base,tam,cor,peso,fonte,w)
    return base
  }

  function linhaDia(y,altura){
    for(const [a,b,w,h,cor] of tracos(p,1)){
      caixa(60+a*4,y+b*altura/24,w*4,h*altura/24,cor,Math.min(10,w*2))
    }
  }

  let fim
  pintura.push(()=>c.drawImage(marca,52,32,66,66))
  texto('Hora Pública',135,78,34,azul,800,'Jakarta')
  c.textAlign='right'
  texto(periodo,1016,78,32,verde,700,'DM',500)
  c.textAlign='left'

  if(comparacao){
    const {registros}=comparacao
    texto('Mais horas agendadas',60,198,68,azul,800,'Jakarta')
    fim=240
    registros.forEach((r,i)=>{
      const y=fim, x=235
      caixa(60,y,960,3,'#d6e5e6')
      const nome=linhas(r.nome,x,y+68,1016-x,40,2,azul,800,'Jakarta')
      texto(r.sigla+' · '+r.detalhe,x,nome+48,32,cinza,600,'DM',1016-x)
      const larguraTempo=registros[0].minutos>=6000?410:242
      const inicioBarra=x+larguraTempo+22, base=nome+114
      texto(tempo(r.minutos),x,base,50,verde,800,'Jakarta',larguraTempo)
      const largura=(1014-inicioBarra)/240
      for(const [a,b,w,h,cor] of tracos(r,r.maximo)){
        caixa(inicioBarra+a*largura,base+(b-24)*2,w*largura,h*2,cor,Math.min(5,w*largura/2))
      }
      fim=base+40
      const topo=(y+fim-158)/2
      pintura.push(()=>c.drawImage(rosto[i],54,topo,158,158))
    })
    texto('Horas agendadas não medem a jornada de trabalho.',60,fim+=40,30,azul,650)
  }else{
    // Nome e órgão em destaque. Reduzir a fonte antes de abreviar um nome longo.
    function identificar(s,y,tam,cor,peso,fonte,max){
      const largura=646
      for(;tam>24;tam--){
        c.font=peso+' '+tam+'px '+fonte
        let n=1, linha=''
        for(const palavra of s.split(/\s+/)){
          const nova=linha?linha+' '+palavra:palavra
          if(c.measureText(nova).width>largura && linha){n++;linha=palavra}
          else linha=nova
        }
        if(n<=max)break
      }
      return linhas(s,60,y,largura,tam,max,cor,peso,fonte)
    }
    if(rosto)pintura.push(()=>c.drawImage(rosto,742,126,270,270))
    else{
      c.textAlign='center'
      texto(p.sigla,874,299,54,azul,800,'Jakarta',240)
      c.textAlign='left'
    }
    const nome=identificar(p.nome,205,60,azul,800,'Jakarta',2)
    const orgao=identificar(p.orgao,nome+61,36,verde,600,'DM',3)
    const divisor=Math.max(418,orgao+42)
    caixa(60,divisor,960,3,'#d6e5e6')

    if(grafico){
      texto(tempo(minutos),58,divisor+136,110,azul,800,'Jakarta')
      texto('Horas agendadas',62,divisor+195,40,verde)
      c.textAlign='right'
      texto(quantidade(total),1018,divisor+195,40,cinza,650)
      c.textAlign='left'
      linhaDia(divisor+216,102)
      fim=divisor+299
    }else if(dias){
      texto(tempo(minutos),58,divisor+125,98,azul,800,'Jakarta')
      texto('Horas agendadas em 7 dias',62,divisor+182,38,verde)
      c.textAlign='right'
      texto(quantidade(total),1018,divisor+182,35,cinza,550,'DM',388)
      c.textAlign='left'
      const max=Math.max(...dias.map(d=>d.minutos))
      const base=divisor+290+(max?210:0)
      dias.forEach(({dia,minutos},i)=>{
        const x=63+i*139
        const h=max?Math.round(210*minutos/max):0
        caixa(x,base-h-5,110,h+5,minutos?verde:'#c4d7da',12)
        texto(tempo(minutos),x,base-h-23,31,minutos?verde:cinza,750,'DM',113)
        c.textAlign='center'
        texto(curta(dia),x+55,base+48,32,cinza)
        texto(diaSemana(dia).slice(0,3),x+55,base+84,29,cinza,500)
        c.textAlign='left'
      })
      fim=base+84
    }else if(destaque){
      texto(hora(eventos[0]),60,divisor+94,58,verde,800,'Jakarta',955)
      fim=linhas(titulo(eventos[0]),60,divisor+180,953,52,10)
    }else if(!total){
      fim=linhas('Sem compromissos publicados até a coleta.',60,divisor+90,930,46,3,cinza)
    }else{
      const faixa=p.faixas?.length>0
      fim=divisor+78
      texto(quantidade(total)+(faixa?' · '+tempo(minutos)+' agendadas':''),60,fim,40,azul,800,'Jakarta',710)
      if(antes){
        c.textAlign='right'
        texto('•••  '+antes+' antes',1010,fim,31,verde)
        c.textAlign='left'
      }
      if(faixa){
        linhaDia(fim+20,84)
        fim+=88
      }
      const tam=eventos.length<=2?44:38
      for(const e of eventos){
        const y=fim+tam+34
        texto(e.diaInteiro?'Dia inteiro':(e.inicio.slice(0,10)===data?e.inicio.slice(11,16):curta(e.inicio.slice(0,10))),60,y,38,verde,800,'DM',153)
        fim=linhas(titulo(e),245,y,771,tam,4)
      }
      if(depois)texto(depois+' depois  •••',60,fim+=58,31,verde)
    }
  }
  const rodape=Math.ceil(fim)+50
  caixa(60,rodape,960,3,'#d6e5e6')
  texto(dominio,60,rodape+70,43,verde,800,'Jakarta')
  texto('Fonte: e-Agendas • CGU',60,rodape+120,25,cinza,500)
  c.textAlign='right'
  texto('Gerado em '+dataBR(gerado.slice(0,10))+' às '+gerado.slice(11,16)+' · Brasília',1020,rodape+120,24,cinza,500,'DM',560)
  canvas.width=1080
  canvas.height=rodape+160
  c.fillStyle='#f7faf9'
  c.fillRect(0,0,canvas.width,canvas.height)
  for(const pintar of pintura)pintar()
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/png'))
}

export function abrirDestaques(comparacao){
  abrir(null,comparacao.data,null,null,false,comparacao)
}

export function modelosAgenda(p,semanal){
  const total=p.compromissos.length
  const opcoes=[]
  if(p.faixas?.length)opcoes.push(['grafico','Minigráfico'])
  opcoes.push(['dia',total>3?'Até 3 itens':'Agenda do dia'])
  if(total>3)opcoes.push(['cinco','Até 5 itens'])
  if(total)opcoes.push(['destaque','Um compromisso'])
  opcoes.push(['semana','7 dias anteriores'])
  return {opcoes,inicial:semanal?'semana':opcoes[0][0]}
}

export function abrir(p,data,consultar,hora,semanal,comparacao,url){
  const comparar=Boolean(comparacao)
  const dialog=document.createElement('dialog')
  dialog.className='cartoes'
  dialog.setAttribute('aria-labelledby','tituloCartao')
  dialog.innerHTML=`<div class="bar"><h2 id="tituloCartao">${comparar?'Compartilhar destaques':url?'Compartilhar imagem':'Compartilhar agenda'}</h2>
    <button class="fechar" aria-label="Fechar">×</button></div>
    <fieldset class="modelos" hidden>
      <legend>Escolha o modelo</legend>
      <div></div>
    </fieldset>
    <select class="escolha" aria-label="Escolha o compromisso" hidden></select>
    <p role="status"></p>
    <div class="resultado" hidden>
      <img alt="">
      <div class="dias" hidden></div>
      <button class="principal">Compartilhar</button>
      <a class="baixar" hidden>Baixar imagem</a>
    </div>`
  const el=s=>dialog.querySelector(s)
  const escolha=el('.escolha'), resultado=el('.resultado')
  const status=el('[role=status]'), enviar=el('button.principal'), baixar=el('.baixar')
  const dias=el('.dias')
  if(!comparar && !url){
    const modelos=el('.modelos')
    modelos.hidden=false
    const {opcoes,inicial}=modelosAgenda(p,semanal)
    el('.modelos div').innerHTML=opcoes.map(([valor,nome])=>
      `<label><input type="radio" name="modelo" value="${valor}" ${valor===inicial?'checked':''}><span>${nome}</span></label>`
    ).join('')
    p.compromissos.forEach((e,i)=>escolha.add(new Option(hora(e)+' · '+titulo(e),i)))
  }
  document.body.append(dialog)
  dialog.showModal()
  let pedido=0, arquivo, periodoAnterior
  const retrato=r=>imagem('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(avatar(r.id,r.sigla)))
  const recursos=Promise.all([imagem('marca.svg'),
    comparar?Promise.all(comparacao.registros.map(retrato)):retrato(p).catch(()=>null),
    document.fonts.load('800 54px Jakarta'),document.fonts.load('700 35px DM')])
  function limpar(){
    if(arquivo) URL.revokeObjectURL(arquivo)
    arquivo=null
  }
  dialog.onclose=()=>{pedido++;limpar();dialog.remove()}
  el('.fechar').onclick=()=>dialog.close()
  async function atualizar(){
    const token=++pedido
    limpar()
    resultado.hidden=true
    dialog.scrollTop=0
    const modo=url?'destaque':el('.modelos input:checked')?.value
    const grafico=modo==='grafico'
    const destaque=modo==='destaque', sete=modo==='semana'
    escolha.hidden=!!url||!destaque
    status.textContent='Preparando imagem…'
    try{
      const [marca,rosto]=await recursos
      if(token!==pedido)return
      let arte
      if(comparar){
        const {periodo,registros}=comparacao
        const descricao=['Mais horas agendadas · '+periodo,
          ...registros.map(r=>r.nome+' · '+r.sigla+' · '+tempo(r.minutos)+' · '+r.detalhe),
          'Horas agendadas não medem a jornada de trabalho.',
          'Fonte: e-Agendas da CGU.'].join('\n')
        const blob=await desenhar({comparacao,periodo,gerado:brasilia()},marca,rosto)
        arte={blob,descricao,nome:nomeImagem('Destaques')}
      }else{
        if(sete && !periodoAnterior) periodoAnterior=await semana(p.id,data,consultar)
        if(token!==pedido)return
        if(sete && !periodoAnterior){
          status.textContent='A semana precisa de sete dias encerrados com coleta válida e cobertura do mesmo titular. Escolha outra data ou a agenda do dia.'
          return
        }
        const {dias:serie,total,minutos}=sete?periodoAnterior:{total:p.compromissos.length,minutos:p.minutos}
        const periodo=sete?dataBR(serie[0].dia)+' a '+dataBR(serie[6].dia):dataBR(data)
        const gerado=brasilia()
        const {eventos,antes,depois}=sete || grafico || destaque
          ? {eventos:destaque?[p.compromissos[url?0:escolha.selectedIndex]]:[],antes:0,depois:0}
          : recorte(p.compromissos,data,gerado,modo==='cinco'?5:3)
        const descricao=[p.nome+' · '+p.orgao,periodo+' · '+quantidade(total)+' · '+tempo(minutos)+' agendadas',
          ...(antes?['… '+quantidade(antes)+' antes']:[]),
          ...eventos.map(e=>hora(e)+' · '+titulo(e)),
          ...(depois?[quantidade(depois)+' depois …']:[]),
          ...(serie||[]).map(d=>diaSemana(d.dia)+' '+curta(d.dia)+' · '+tempo(d.minutos)),
          'Fonte: e-Agendas da CGU. Horas agendadas não medem jornada de trabalho.'].join('\n')
        const blob=await desenhar({p,data,periodo,dias:serie,total,minutos,eventos,hora,destaque,grafico,antes,depois,gerado},marca,rosto)
        arte={blob,descricao,serie,nome:nomeImagem(p.sigla)}
      }
      const {blob,descricao,serie,nome}=arte
      if(token!==pedido)return
      arquivo=URL.createObjectURL(blob)
      el('img').alt=descricao
      el('img').src=arquivo
      baixar.download=nome
      baixar.href=arquivo
      dias.hidden=!sete
      dias.replaceChildren()
      for(const d of serie||[]){
        const a=document.createElement('a')
        a.href=link(p.id,d.dia)
        a.textContent=curta(d.dia)
        const rotulo=document.createElement('span')
        rotulo.textContent=diaSemana(d.dia).slice(0,3)
        a.append(rotulo)
        dias.append(a)
      }
      function usarDownload(){
        enviar.hidden=true
        baixar.hidden=false
      }
      enviar.hidden=false
      baixar.hidden=true
      const dados=navigator.share && navigator.canShare && window.File &&
        dadosImagem(new File([blob],nome,{type:'image/png'}),d=>navigator.canShare(d),url)
      if(!dados){
        usarDownload()
      }else{
        enviar.onclick=async()=>{
          try{await navigator.share(dados)}
          catch(e){
            if(e.name==='AbortError' || token!==pedido)return
            usarDownload()
            status.textContent='O aparelho não conseguiu compartilhar. Salve a imagem para enviar pelo aplicativo.'
          }
        }
      }
      status.textContent=''
      resultado.hidden=false
    }catch{
      if(token===pedido)status.textContent='Não foi possível criar a imagem. Confira a conexão e tente novamente.'
    }
  }
  dialog.onchange=atualizar
  atualizar()
}
