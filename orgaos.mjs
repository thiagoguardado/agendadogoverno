// Pictogramas em duas cores, em uma grade de 24 unidades. A chave é a pasta.
const azul='#103746', verde='#00836d', ouro='#ffbb29', coral='#ef6253', roxo='#7754af', mar='#287bc1'
const forma=(d,fill=azul)=>`<path fill="${fill}" d="${d}"/>`
const ponto=(x,y,r,fill=azul)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const linha=(d,stroke=azul,w=2.4)=>`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const banco=forma('M1 9L12 2L23 9Z',mar)+forma('M3 19H21V22H3ZM5 10H8V18H5ZM10.5 10H13.5V18H10.5ZM16 10H19V18H16Z')
const livro=forma('M1 5Q7 3 11 6V21Q6 18 1 20Z',mar)+forma('M23 5Q17 3 13 6V21Q18 18 23 20Z')
const escudo=cor=>forma('M12 1L21 5V11Q21 18 12 23Q3 18 3 11V5Z',cor)
const folhas=forma('M12 14Q2 14 2 4Q12 4 12 14M12 12Q12 2 22 2Q22 12 12 12',verde)
export const simbolos={
  MS:forma('M8 2H16V8H22V16H16V22H8V16H2V8H8Z',coral),
  MME:forma('M14 1L3 14H10L8 23L21 9H14Z','#efa400'),
  MAPA:linha('M12 21V6',verde)+forma('M12 9Q6 5 12 0Q18 5 12 9M11 13Q4 13 4 5Q11 5 11 13M13 13Q20 13 20 5Q13 5 13 13M11 19Q4 19 4 12Q11 12 11 19M13 19Q20 19 20 12Q13 12 13 19',ouro),
  MCID:forma('M2 21V9H10V21Z',mar)+forma('M11 21V2H21V21Z')+linha('M15 7H17M15 12H17M15 17H17',ouro),
  MIDR:forma('M1 20L10 4L20 20Z',verde)+forma('M9 20L17 9L23 20Z')+ponto(18,5,3,ouro),
  MPO:forma('M11 2A10 10 0 1 0 22 13H11Z',verde)+forma('M13 1V11H23Q22 2 13 1',ouro),
  MF:ponto(12,12,10,ouro)+linha('M15 7H11C6 7 6 12 11 12H13C18 12 18 17 13 17H9M12 5V7M12 17V19'),
  MGISP:linha('M3 7H21M3 17H21')+ponto(8,7,4,verde)+ponto(16,17,4,verde),
  MCOM:linha('M12 10V21M8 21H16')+linha('M5 3Q-1 9 5 15M19 3Q25 9 19 15',mar)+ponto(12,9,4,mar),
  MT:forma('M8 2H16L22 22H2Z')+linha('M12 6V9M12 15V19',ouro),
  SG:forma('M2 4H22V17H12L6 22V17H2Z',verde)+linha('M7 10H17','white'),
  MTur:forma('M21 2Q24 4 17 10L20 20L17 22L12 14L7 18V22L4 20L1 17L6 16L10 11L2 6L4 4L14 7Q19 1 21 2',mar),
  BCB:banco,
  MMA:forma('M4 19Q-2 4 22 2Q23 24 4 19',verde)+linha('M3 22L15 10'),
  MD:escudo(azul)+forma('M12 5L14 10H19L15 13L16 18L12 15L8 18L9 13L5 10H10Z',ouro),
  'SRI/PR':linha('M10 8L7 8A5 5 0 0 0 7 18H10M14 6H17A5 5 0 0 1 17 16H14',verde,3)+linha('M8 12H16'),
  MDS:forma('M1 11H23Q22 21 12 21Q2 21 1 11',coral)+linha('M8 3L7 7M13 3L12 7M18 3L17 7'),
  MEC:livro,
  MPI:forma('M12 1L22 12L12 23L2 12Z',coral)+forma('M12 6L17 12L12 18L7 12Z',ouro)+ponto(12,12,2),
  MTE:linha('M8 8V4H16V8')+forma('M2 7H22V21H2Z')+linha('M3 13H21',ouro),
  MDIC:forma('M2 21V11L9 7V11L15 7V11H17V3H21V21Z')+linha('M6 16H8M13 16H15',ouro),
  'GSI/PR':escudo(verde)+linha('M7 11L11 15L17 8','white'),
  MRE:ponto(12,12,10,mar)+linha('M3 12H21M12 3Q3 12 12 21Q21 12 12 3','white',1.8),
  'CC-PR':linha('M5 3V22')+forma('M6 3H22L18 9L22 15H6Z',verde),
  MESP:linha('M7 6H2Q2 14 10 14M17 6H22Q22 14 14 14M12 14V20M7 21H17')+forma('M5 2H19Q19 16 12 16Q5 16 5 2',ouro),
  MEMP:forma('M4 10H20V21H4Z')+forma('M4 3H20L23 11H1Z',coral)+forma('M9 14H15V21H9Z','white'),
  MIR:ponto(12,12,10,roxo)+linha('M7 9H17M7 15H17','white',3),
  MPA:forma('M1 12Q8 0 18 10L23 6V18L18 14Q8 24 1 12',mar)+ponto(7,11,1.6,'white'),
  SECOM:forma('M5 12L8 22H12L10 12Z')+forma('M2 8H8L21 2V20L8 14H2Z',coral),
  MPOR:forma('M1 14H23L18 21H6Z')+forma('M11 1V12H2ZM13 4V12H21Z',mar),
  CGU:forma('M4 4H20V22H4Z',verde)+forma('M8 1H16V6H8Z')+linha('M8 13L11 16L16 10','white'),
  MJSP:linha('M12 3V21M4 6H20M8 21H16')+forma('M5 6L0 16Q5 21 10 16ZM19 6L14 16Q19 21 24 16Z','#d78a00'),
  MPS:linha('M12 11V19Q10 24 7 20')+forma('M1 13A11 11 0 0 1 23 13Z',mar),
  MDA:folhas+linha('M12 13V20M5 21H19'),
  MCTI:linha('M8 2H16M9 2V9L3 21H21L15 9V2')+forma('M9 13H15L18 19H6Z',roxo),
  MMULHERES:linha('M12 14V22M8 18H16M12 2A6 6 0 1 1 11.99 2',roxo,3),
  MinC:forma('M12 2C-2 2-2 22 12 22C20 22 11 14 18 14C26 14 22 2 12 2',roxo)+ponto(7,10,2,ouro)+ponto(13,6.5,2,'white')+ponto(8,16,2,coral),
  MDHC:forma('M12 22L3 13C-4 4 7 -2 12 6C17 -2 28 4 21 13Z',coral)
}
export const simbolo=sigla=>Object.hasOwn(simbolos,sigla)?simbolos[sigla]:banco
