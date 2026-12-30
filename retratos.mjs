import {simbolo} from './orgaos.mjs'
// Retratos B — desenhos originais em formas planas. Guia e catálogo em docs/RETRATOS.md.
const tintas={azul:'#093e48',preto:'#132e38',cafe:'#563735',castanho:'#804434',mel:'#c07b47',
  grafite:'#425768',sal:'#788c9c',prata:'#b8cad2',neve:'#e8eef1',ouro:'#ffbf25',verde:'#006052',tartaruga:'#8c4b27'}
const peles=['#ffcbab','#ffb68b','#eb995e','#d38449','#ae592f','#834027','#693321']
const path=(d,fill)=>`<path fill="${fill}" d="${d}"/>`
const bola=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const risco=(d,cor,w)=>`<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round"/>`
const rostos={
  oval:'M29 60Q28 24 60 24Q94 24 92 62Q91 104 60 106Q29 104 29 60Z',
  cheio:'M26 57Q26 24 60 24Q94 24 94 60L96 78Q93 106 60 106Q24 105 24 77Z',
  reto:'M30 59Q27 24 61 24Q91 24 91 58L94 90Q94 104 77 105L46 105Q30 105 29 90Z',
  fino:'M31 59Q30 25 61 25Q92 25 89 61Q84 98 66 109Q59 113 52 108Q33 87 31 59Z',
  largo:'M25 61Q23 26 58 25Q96 24 95 60L96 83Q95 99 76 105Q55 111 38 102Q25 94 25 61Z',
  pera:'M32 52Q35 25 59 25Q87 24 90 54L98 83Q100 107 61 107Q21 107 25 83Z'
}
const fundos={
  coque:'M32 74C6 42 31 17 54 18C93 10 107 58 84 79Z',
  ondas:'M39 91Q17 99 14 78Q2 66 14 47Q8 22 36 20Q55 0 81 16Q107 10 107 46Q119 61 105 76Q104 103 80 95Z',
  cachos:'M34 97Q13 105 16 84Q0 78 11 59Q1 39 21 34Q22 17 42 19Q50 1 68 14Q86 4 93 23Q116 24 108 46Q125 60 109 73Q117 97 89 96Z',
  afro:'M34 97C9 106 0 84 12 68C-2 52 6 32 24 30C26 13 42 11 51 17C67 0 93 9 94 29C118 21 125 53 107 65C119 86 99 101 84 98Z',
  longo:'M61 11C16 9 27 59 12 88Q6 105 42 103L90 102Q117 101 105 82C91 57 110 12 61 11Z',
  curto:'M33 85C6 89 14 25 41 19Q74 4 91 30Q110 46 99 84Q94 92 84 90Z',
  trancas:'M24 99Q15 102 20 81L24 41Q31 16 60 15Q94 16 97 53L103 93Q99 104 92 90L82 62L35 61Z'
}
const cabelos={
  liso:'M29 69Q14 18 52 19C97 11 97 38 91 68L84 42Q67 50 48 38Q30 32 29 69Z',
  topete:'M29 70Q12 51 25 35Q22 18 45 18C65 20 74 -1 89 18Q100 25 89 34Q104 40 91 70L83 39Q67 49 48 38Q29 30 29 70Z',
  onda:'M29 69Q4 54 21 35Q18 15 44 21C63 26 72 0 88 17Q100 28 90 38Q108 47 90 66L83 40C62 48 59 28 40 36Q29 41 29 69Z',
  lado:'M30 66Q15 40 32 30Q43 13 68 17L87 14Q91 20 85 26Q104 36 90 67L81 37Q66 51 38 43Z',
  cheio:'M27 70Q13 62 20 46Q11 30 30 24Q35 11 53 17Q70 4 81 18Q99 13 98 34Q107 48 93 70L86 42Q75 46 66 41Q52 49 42 40Q32 43 27 70Z',
  entradas:'M29 70Q15 39 34 27Q58 10 84 24Q102 35 91 70L84 41Q81 33 74 39Q58 47 46 38Q32 28 29 70Z',
  ralo:'M27 71Q14 37 37 26Q60 12 83 28Q102 35 93 70Q88 61 86 49Q81 26 60 28Q33 28 32 59Z',
  rente:'M28 68Q16 18 60 19Q102 19 92 66L84 38Q60 28 36 38Z',
  crespo:'M28 70Q17 57 23 45Q17 34 30 30Q26 19 41 19Q51 7 62 17Q77 7 84 22Q99 21 96 35Q107 45 92 70L86 44Q79 47 72 39Q62 46 55 37Q46 44 39 39Q29 42 28 70Z',
  calvo:'M26 73Q15 50 35 35L34 71ZM94 73Q105 50 85 35L86 71Z',
  careca:'',
  partido:'M28 74Q13 16 57 17Q101 12 92 72Q78 64 62 32Q53 53 28 60Z',
  franja:'M27 70Q15 15 64 15Q99 16 92 69L82 40Q71 56 32 53Z',
  coque:'M29 67Q19 26 56 21Q92 16 91 65Q80 40 60 39Q42 39 29 67Z',
  livre:'M27 68Q16 49 32 30Q77 3 92 43L91 67Q84 36 61 36Q35 35 27 68Z'
}
const pelos={
  barba:'M16 56L31 63Q36 94 47 84Q60 77 73 84Q84 94 89 63L104 56V114H16Z',
  curta:'M16 64L28 68Q34 99 60 98Q86 99 92 68L104 64V114H16Z',
  bigode:'M40 86Q46 76 60 79Q74 76 80 86Q68 87 60 84Q52 87 40 86Z',
  cavanhaque:'M40 89Q46 76 60 81Q74 76 80 89L74 105Q60 113 46 105Z'
}
const oculos={
  redondo:'M56 70A14 14 0 1 1 28 70A14 14 0 1 1 56 70M64 70A14 14 0 1 0 92 70A14 14 0 1 0 64 70M56 69Q60 66 64 69',
  quadrado:'M26 62Q43 59 56 63Q58 81 43 81Q28 81 26 62ZM64 63Q78 59 94 62Q92 81 77 81Q62 81 64 63ZM56 65H64',
  fino:'M26 65H56Q57 78 42 78Q27 78 26 65ZM64 65H94Q93 78 78 78Q63 78 64 65ZM56 67H64'
}
const bocas={sorriso:'M53 89Q60 97 69 89',leve:'M55 90Q61 94 68 89',aberto:'M50 88Q59 102 70 88'}
const sobrancelhas={arco:'M32 55Q39 48 49 53M71 53Q81 48 88 55',reta:'M33 54L48 52M72 52L87 54',alta:'M32 53Q40 45 49 51M71 54Q80 51 88 54'}

// ID do vínculo → pele, rosto, cabelo, cor, inclinação em graus, detalhes opcionais.
const pessoas={
  40732:[1,'largo','cheio','sal',-9,'quadrado aberto curta prata'], // Alexandre Padilha
  14248:[1,'reto','calvo','cafe',9,'barba grafite reta leve'], // Alexandre Silveira
  48778:[1,'fino','lado','grafite',-8,'reta mechas'], // André de Paula
  48835:[2,'oval','calvo','grafite',8,'leve'], // Vladimir Lima
  15618:[2,'oval','rente','sal',-12,'fino leve'], // Waldez Góes
  48829:[0,'fino','entradas','preto',8,'barba reta'], // Bruno Moretti
  48470:[1,'fino','entradas','grafite',-9,'barba sal'], // Dario Durigan
  15262:[1,'oval','livre','cafe',10,'cachos aberto perola'], // Esther Dweck
  41986:[1,'cheio','onda','castanho',-10,'mechas arco'], // Frederico Siqueira
  48728:[2,'largo','ralo','grafite',7,'quadrado reta'], // George Santoro
  46227:[1,'cheio','cheio','azul',-11,'barba alta'], // Guilherme Boulos
  46984:[2,'oval','rente','preto',8,'aberto'], // Gustavo Feliciano
  39560:[1,'fino','lado','cafe',-12,'alta'], // Gabriel Galípolo
  48767:[0,'oval','ralo','prata',7,'quadrado curta leve'], // João Paulo Capobianco
  14309:[2,'fino','ralo','sal',-11,'leve'], // José Múcio
  49011:[2,'largo','entradas','sal',10,'fino arco'], // José Guimarães
  15300:[2,'cheio','liso','preto',-9,'aberto alta'], // Wellington Dias
  48758:[1,'reto','cheio','grafite',9,'curta arco'], // Leonardo Barchini
  49479:[3,'largo','lado','preto',-8,'reta'], // Eloy Terena
  17900:[2,'cheio','entradas','grafite',12,'quadrado sal curta'], // Luiz Marinho
  48764:[1,'largo','lado','sal',-10,'barba grafite alta'], // Márcio Elias Rosa
  20834:[1,'fino','calvo','prata',6,'reta leve'], // Marcos Amaro
  18342:[1,'reto','ralo','prata',-7,'bigode leve'], // Mauro Vieira
  48838:[1,'cheio','partido','castanho',8,'curto perola'], // Miriam Belchior
  48722:[1,'largo','onda','grafite',-8,'mechas arco aberto'], // Paulo Henrique Cordeiro
  49427:[2,'oval','entradas','preto',12,'quadrado barba'], // Paulo Henrique Pereira
  48658:[5,'oval','partido','preto',-9,'trancas argola'], // Rachel Barros
  48655:[3,'cheio','rente','azul',9,'quadrado barba aberto'], // Edipo Cruz
  39729:[1,'fino','rente','prata',-8,'quadrado curta'], // Sidônio Palmeira
  48773:[1,'reto','topete','azul',11,'arco'], // Tomé Franca
  14232:[1,'reto','topete','sal',-9,'barba grafite quadrado'], // Vinicius de Carvalho
  47231:[2,'fino','rente','sal',9,'alta leve'], // Wellington César
  42176:[1,'largo','lado','azul',-6,'quadrado tartaruga reta'], // Wolney Queiroz
  48876:[0,'fino','partido','cafe',-11,'longo perola'], // Fernanda Machiaveli
  14418:[2,'oval','partido','cafe',10,'cachos gota aberto'], // Luciana Santos
  42329:[0,'fino','lado','castanho',-8,'curto gota leve'], // Márcia Lopes
  16097:[4,'cheio','crespo','castanho',12,'cachos argola aberto'], // Margareth Menezes
  48660:[1,'oval','partido','cafe',-12,'curto quadrado aberto'], // Janine Mello

  // Vínculos anteriores
  14450:[3,'fino','coque','azul',-15,'coque redondo verde gota'],
  14641:[1,'reto','onda','azul',-13,'mechas arco'],
  15917:[4,'oval','livre','azul',-12,'afro argola'],
  14380:[1,'oval','partido','cafe',9,'ondas perola'],
  11017:[1,'largo','ralo','grafite',-9,'quadrado arco'],
  1663:[1,'fino','entradas','grafite',12,'quadrado alta'],
  20027:[1,'reto','topete','grafite',-8,'fino aberto'],
  15563:[1,'cheio','rente','preto',10,'arco aberto'],
  17565:[1,'fino','partido','cafe',-7,'longo perola'],
  14349:[2,'oval','lado','cafe',-10,'curta alta'],
  216:[1,'reto','liso','castanho',10,'curta reta'],
  16731:[1,'cheio','rente','sal',-12,'alta aberto'],
  14665:[1,'cheio','cheio','sal',-9,'aberto'],
  2688:[1,'largo','rente','prata',11,'arco'],
  23660:[1,'largo','topete','azul',-11,'mechas aberto'],
  14578:[1,'oval','livre','mel',11,'longo gota'],
  4371:[2,'oval','lado','azul',-7,'curta aberto'],
  2038:[1,'largo','entradas','grafite',12,'mechas leve'],
  1133:[1,'reto','rente','sal',-6,'reta leve'],
  40722:[0,'oval','partido','mel',-11,'ondas perola aberto'],
  14228:[2,'reto','entradas','azul',8,'reta aberto'],
  5389:[0,'oval','rente','castanho',-7,'quadrado curta'],
  21599:[3,'oval','partido','preto',9,'longo gota faixa'],
  16352:[0,'fino','calvo','prata',-10,'fino leve'],
  20602:[1,'fino','calvo','grafite',9,'alta'],
  14420:[1,'cheio','ralo','neve',6,'fino leve'],
  4082:[1,'oval','calvo','sal',-8,'arco leve'],
  14260:[1,'pera','rente','sal',10,'arco aberto'],
  349:[2,'largo','lado','preto',-11,'reta'],
  25883:[2,'cheio','topete','azul',8,'alta aberto'],
  15692:[1,'fino','livre','sal',9,'ondas aberto'],
  49140:[2,'reto','entradas','grafite',-9,'mechas leve'],
  28006:[1,'cheio','calvo','neve',11,'aberto alta'],
  37743:[1,'largo','topete','sal',-12,'barba prata aberto'],
  34895:[2,'reto','ralo','grafite',7,'quadrado barba'],
  25326:[1,'oval','partido','azul',12,'arco leve'],
  1202:[1,'oval','liso','grafite',-8,'fino arco'],
  47163:[2,'fino','liso','preto',8,'barba arco'],
  31008:[0,'largo','entradas','neve',-7,'reta leve'],
  14229:[2,'cheio','lado','azul',9,'fino aberto'],
  773:[1,'largo','liso','grafite',-8,'mechas alta'],
  20949:[1,'pera','lado','sal',10,'mechas aberto'],
  16994:[1,'reto','lado','prata',-10,'arco aberto'],
  3864:[1,'oval','ralo','prata',9,'barba sal fino'],
  18302:[1,'cheio','partido','mel',-8,'curto perola'],
  37714:[4,'oval','livre','sal',-9,'cachos perola aberto'],
  15401:[5,'cheio','careca','azul',8,'quadrado aberto']
}
const mesmos={15018:40732,16683:48778,14617:37743,17320:28006}

let sequencia=0
export function avatar(id,sigla){
  const rosto=retrato(id,'face-'+(++sequencia))
  const cor=['#d9f6ec','#e4efff','#fff1ca','#eae7ff','#dff3f7'][Number(id)%5]||'#d9f6ec'
  const fundo=bola(60,60,60,cor)
  const marca=simbolo(sigla)
  const arte=rosto
    ? rosto+bola(107,107,24,'white')+'<circle cx="107" cy="107" r="23" fill="none" stroke="#103746" stroke-opacity=".14" stroke-width="2"/><g transform="translate(90 90) scale(1.42)">'+marca+'</g>'
    : '<g transform="translate(24 24) scale(3)">'+marca+'</g>'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="132" height="132" viewBox="0 0 132 132" aria-hidden="true">${fundo}${arte}</svg>`
}

export function retrato(id,recorte){
  const receita=pessoas[mesmos[id]??id]
  if(!Array.isArray(receita))return ''
  const [tom,forma,cabelo,cor,graus,extras='']=receita
  const op=extras.split(' ')
  const tem=x=>op.includes(x)
  const escolha=grupo=>op.find(x=>Object.hasOwn(grupo,x))
  const pele=peles[tom],fio=tintas[cor],tinta='#13232d',ouro=tintas.ouro
  const fundo=escolha(fundos), barba=escolha(pelos), lente=escolha(oculos)
  let svg=''
  if(fundo)svg+=path(fundos[fundo],fio)
  if(!fundo && cabelo!=='careca' && cabelo!=='calvo')
    svg+=path('M32 57Q18 21 59 22Q102 22 88 57L82 48H38Z',fio)
  if(tem('coque'))svg+=bola(50,22,20,fio)
  svg+=path(rostos[forma],pele)
  if(cabelos[cabelo])svg+=path(cabelos[cabelo],fio)
  if(tem('mechas'))svg+=path('M29 43Q20 54 28 73L35 72L34 39ZM87 40L86 71L93 72Q99 49 87 40',tintas.sal)
  if(tem('faixa'))svg+=risco('M25 46Q57 33 94 46',ouro,6)
  for(const x of [29,91]){
    if(tem('gota'))svg+=path(`M${x} 76q-10 21 0 21q10 0 0-21`,ouro)
    if(tem('perola'))svg+=bola(x,82,4,ouro)
    if(tem('argola'))svg+=`<circle cx="${x}" cy="85" r="9" fill="none" stroke="${ouro}" stroke-width="5"/>`
  }
  const ceja=escolha(sobrancelhas)
  if(ceja)svg+='<g transform="translate(8 0) scale(.87 1)">'+risco(sobrancelhas[ceja],fio===tintas.neve?tintas.sal:fio,4.8)+'</g>'
  const barbaCor=tintas[escolha(tintas)]||fio
  if(barba){
    const ref=recorte||'face-'+Number(mesmos[id]??id)
    svg+=`<defs><clipPath id="${ref}">${path(rostos[forma],'white')}</clipPath></defs><g clip-path="url(#${ref})">${path(pelos[barba],barbaCor)}</g>`
  }
  svg+=bola(43,70,2.95,tinta)+bola(77,70,2.95,tinta)
  if(lente)svg+='<g transform="translate(0 -2)">'+risco(oculos[lente],tem('verde')?tintas.verde:tem('tartaruga')?tintas.tartaruga:tinta,lente==='fino'?2.2:3.6)+'</g>'
  const claro=['barba','cavanhaque'].includes(barba) && !['prata','neve'].includes(escolha(tintas))
  svg+=risco(bocas[escolha(bocas)||'sorriso'],claro?'#ffdfc7':tinta,3.4)
  const escala=tem('afro')?0.89:tem('cachos')||tem('coque')?0.87:tem('argola')?0.92:1
  const grupo=`<g transform="translate(60 60) scale(${escala}) rotate(${graus}) translate(-60 -60)">${svg}</g>`
  return recorte?grupo:`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">${grupo}</svg>`
}
