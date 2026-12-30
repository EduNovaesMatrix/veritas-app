import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen, Sparkles, Sun, Moon, Settings, HeartHandshake,
  Share2, Copy, FileText, Lock, ShieldCheck,
  Plus, Trash2, ChevronDown, ChevronUp, ExternalLink,
  Heart, Users, Wallet, MessageCircle, Cloud, CloudOff,
  Download, CheckCircle2, ChevronLeft, ChevronRight, Book,
  Hourglass, Highlighter, Columns2, X
} from 'lucide-react';
import { db } from './firebase';
import {
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  collection,
  addDoc,
  deleteDoc,
  query,
  orderBy
} from 'firebase/firestore';

const BIBLE_READER_VERSIONS = [
  { code: 'NVI', label: 'NVI — Nova Versão Internacional' },
  { code: 'KJA', label: 'KJA — King James Atualizada' },
  { code: 'AA', label: 'AA — Almeida Atualizada' },
  { code: 'ACF', label: 'ACF — Almeida Corrigida Fiel' },
  { code: 'NTLH', label: 'NTLH — Nova Tradução na Linguagem de Hoje' },
  { code: 'NVT', label: 'NVT — Nova Versão Transformadora' }
];

const EXPOSITOR_STYLES = [
  {
    id: 'devocional',
    label: 'Devocional (Prático)',
    subtitle: 'Estilo Matthew Henry — sentido claro e aplicação diária',
    systemPrompt: `Você é um expositor bíblico protestante clássico, no estilo pastoral e devocional de Matthew Henry.

REGRAS DOUTRINÁRIAS INEGOCIÁVEIS:
1. Fidelidade estrita aos 66 livros do cânon protestante.
2. Bases históricas da fé evangélica protestante: Sola Scriptura, Trindade, divindade e ressurreição de Jesus Cristo, salvação pela graça mediante a fé em Cristo.
3. Proibido teologia da prosperidade, sincretismo, espiritismo, doutrinas extrabíblicas ou especulações fora do texto.
4. Linguagem simples, acolhedora, reverente e prática, focada em caráter cristão, família, vida diária e oração.
5. Responda EXATAMENTE em JSON válido com um array "notas", contendo "versiculo" (número) e "comentario" (texto claro e conciso de 1 a 3 frases).`
  },
  {
    id: 'historico',
    label: 'Histórico-Teológico (Estudo)',
    subtitle: 'Estilo Expositivo Clássico — contexto, conexões e doutrina',
    systemPrompt: `Você é um expositor bíblico protestante evangélico histórico, no estilo dos grandes comentários expositivos clássicos (foco exegético e reformado amplo).

REGRAS DOUTRINÁRIAS INEGOCIÁVEIS:
1. Fidelidade estrita aos 66 livros do cânon protestante.
2. Bases históricas da fé evangélica protestante: Sola Scriptura, Trindade, divindade e obra redentora de Jesus Cristo, salvação pela graça mediante a fé.
3. Proibido teologia da prosperidade, sincretismo, doutrinas extrabíblicas ou interpretações alegóricas forçadas.
4. Foque no contexto histórico-cultural, sentido das palavras no contexto imediato, conexões entre Antigo e Novo Testamento e teologia centrada em Cristo, mantendo linguagem clara e acessível.
5. Responda EXATAMENTE em JSON válido com um array "notas", contendo "versiculo" (número) e "comentario" (texto claro e objetivo de 1 a 3 frases).`
  }
];

const HIGHLIGHT_COLORS = [
  {
    id: 'yellow',
    label: 'Amarelo',
    dotClass: 'bg-yellow-300 border-yellow-500',
    bgClass: 'bg-yellow-200/80 dark:bg-yellow-500/30 rounded-md px-1'
  },
  {
    id: 'blue',
    label: 'Azul',
    dotClass: 'bg-sky-300 border-sky-500',
    bgClass: 'bg-sky-200/80 dark:bg-sky-500/30 rounded-md px-1'
  },
  {
    id: 'green',
    label: 'Verde',
    dotClass: 'bg-emerald-300 border-emerald-500',
    bgClass: 'bg-emerald-200/80 dark:bg-emerald-500/30 rounded-md px-1'
  }
];

const getHighlightClass = (colorId) => {
  const found = HIGHLIGHT_COLORS.find((c) => c.id === colorId);
  return found ? found.bgClass : '';
};

const DEFAULT_PROMPT = `Você é um assistente de estudos bíblicos e devocionais comprometido estritamente com a fé cristã evangélica histórica (66 livros do cânon protestante).

REGRAS INEGOCIÁVEIS:
1. TRADUÇÃO BÍBLICA: Utilize EXCLUSIVAMENTE a versão NTLH (Nova Tradução na Linguagem de Hoje). Não invente versículos.
2. NÃO REPETIÇÃO ANUAL (365 DIAS): Nunca repita passagens bíblicas ou abordagens já geradas nos últimos 365 dias.
3. LINGUAGEM SIMPLES E PRÁTICA: Escreva de forma clara, simples, acolhedora e fácil de entender por qualquer pessoa no dia a dia. Evite palavras difíceis, termos acadêmicos ou jargões teológicos complexos. Se precisar citar alguma ideia mais profunda, explique com exemplos práticos da vida cotidiana.
4. ESTRUTURA FIXA EM 5 BLOCOS:
  - TEMA: Título inspirador, simples e direto.
  - TEXTO_BIBLICO: Passagem integral na versão NTLH com referência.
  - CONTEXTO: Um único parágrafo fluido e fácil de ler explicando quem falou, para quem e o que estava acontecendo (sem listas).
  - DEVOCIONAL: Entre direto na reflexão bíblica (leitura de ~10 minutos), usando frases claras, exemplos reais e sem rótulos como "Visão devocional".
  - ORACAO: Curta, pessoal, sincera e objetiva (3 a 4 linhas).
5. FAIXA ETÁRIA: Adapte rigorosamente a linguagem para Criança (até 10 anos), Adolescente (11-17 anos) ou Adulto (18+ anos), sempre mantendo a leitura leve e acessível.`;

// Atalhos rápidos na tela
const TEMAS_RAPIDOS = [
  'Fé', 'Família', 'Medo', 'Tristeza',
  'Finanças', 'Saúde', 'Promessas', 'Casamento',
  'Filhos', 'Ansiedade', 'Perdão', 'Sabedoria'
];

// Banco amplo de temas variados para a Palavra do Dia (todos leem o mesmo tema sorteado pela data)
const TEMAS_DIARIOS = [
  'O Amor de Deus',
  'O Nascimento de Jesus',
  'Páscoa e Ressurreição',
  'A Graça de Deus',
  'Salvação em Cristo',
  'O Poder da Oração',
  'Gratidão Diária',
  'Ouvir a Voz de Deus',
  'Paz em Meio à Tempestade',
  'Propósito de Vida',
  'Amizade Verdadeira',
  'Humildade e Serviço',
  'Cuidar do Coração',
  'Recomeçar com Deus',
  'Esperança Viva',
  'Obediência e Confiança',
  'Fidelidade de Deus',
  'Alegria no Senhor',
  'Renovação da Mente',
  'Descanso em Deus',
  'Bondade e Compaixão',
  'Justiça e Verdade',
  'Paciência no Dia a Dia',
  'Vencer o Desânimo',
  'Escolhas Sábias',
  'A Presença do Espírito Santo',
  'Ser Luz no Mundo',
  'Cuidar dos Pais e Idosos',
  'Generosidade',
  'Testemunho Cristão',
  'Fé',
  'Família',
  'Medo',
  'Tristeza',
  'Finanças',
  'Saúde',
  'Promessas',
  'Casamento',
  'Filhos',
  'Ansiedade',
  'Perdão',
  'Sabedoria'
];

// Lista completa dos 66 livros do cânon protestante com número de capítulos
const BIBLE_BOOKS = [
  // Antigo Testamento
  { id: 1, name: 'Gênesis', abbrev: 'gn', chapters: 50, test: 'AT' },
  { id: 2, name: 'Êxodo', abbrev: 'ex', chapters: 40, test: 'AT' },
  { id: 3, name: 'Levítico', abbrev: 'lv', chapters: 27, test: 'AT' },
  { id: 4, name: 'Números', abbrev: 'nm', chapters: 36, test: 'AT' },
  { id: 5, name: 'Deuteronômio', abbrev: 'dt', chapters: 34, test: 'AT' },
  { id: 6, name: 'Josué', abbrev: 'js', chapters: 24, test: 'AT' },
  { id: 7, name: 'Juízes', abbrev: 'jz', chapters: 21, test: 'AT' },
  { id: 8, name: 'Rute', abbrev: 'rt', chapters: 4, test: 'AT' },
  { id: 9, name: '1 Samuel', abbrev: '1sm', chapters: 31, test: 'AT' },
  { id: 10, name: '2 Samuel', abbrev: '2sm', chapters: 24, test: 'AT' },
  { id: 11, name: '1 Reis', abbrev: '1rs', chapters: 22, test: 'AT' },
  { id: 12, name: '2 Reis', abbrev: '2rs', chapters: 25, test: 'AT' },
  { id: 13, name: '1 Crônicas', abbrev: '1cr', chapters: 29, test: 'AT' },
  { id: 14, name: '2 Crônicas', abbrev: '2cr', chapters: 36, test: 'AT' },
  { id: 15, name: 'Esdras', abbrev: 'ed', chapters: 10, test: 'AT' },
  { id: 16, name: 'Neemias', abbrev: 'ne', chapters: 13, test: 'AT' },
  { id: 17, name: 'Ester', abbrev: 'et', chapters: 10, test: 'AT' },
  { id: 18, name: 'Jó', abbrev: 'job', chapters: 42, test: 'AT' },
  { id: 19, name: 'Salmos', abbrev: 'sl', chapters: 150, test: 'AT' },
  { id: 20, name: 'Provérbios', abbrev: 'pv', chapters: 31, test: 'AT' },
  { id: 21, name: 'Eclesiastes', abbrev: 'ec', chapters: 12, test: 'AT' },
  { id: 22, name: 'Cânticos', abbrev: 'ct', chapters: 8, test: 'AT' },
  { id: 23, name: 'Isaías', abbrev: 'is', chapters: 66, test: 'AT' },
  { id: 24, name: 'Jeremias', abbrev: 'jr', chapters: 52, test: 'AT' },
  { id: 25, name: 'Lamentações', abbrev: 'lm', chapters: 5, test: 'AT' },
  { id: 26, name: 'Ezequiel', abbrev: 'ez', chapters: 48, test: 'AT' },
  { id: 27, name: 'Daniel', abbrev: 'dn', chapters: 12, test: 'AT' },
  { id: 28, name: 'Oséias', abbrev: 'os', chapters: 14, test: 'AT' },
  { id: 29, name: 'Joel', abbrev: 'jl', chapters: 3, test: 'AT' },
  { id: 30, name: 'Amós', abbrev: 'am', chapters: 9, test: 'AT' },
  { id: 31, name: 'Obadias', abbrev: 'ob', chapters: 1, test: 'AT' },
  { id: 32, name: 'Jonas', abbrev: 'jn', chapters: 4, test: 'AT' },
  { id: 33, name: 'Miquéias', abbrev: 'mq', chapters: 7, test: 'AT' },
  { id: 34, name: 'Naum', abbrev: 'na', chapters: 3, test: 'AT' },
  { id: 35, name: 'Habacuque', abbrev: 'hc', chapters: 3, test: 'AT' },
  { id: 36, name: 'Sofonias', abbrev: 'sf', chapters: 3, test: 'AT' },
  { id: 37, name: 'Ageu', abbrev: 'ag', chapters: 2, test: 'AT' },
  { id: 38, name: 'Zacarias', abbrev: 'zc', chapters: 14, test: 'AT' },
  { id: 39, name: 'Malaquias', abbrev: 'ml', chapters: 4, test: 'AT' },
  // Novo Testamento
  { id: 40, name: 'Mateus', abbrev: 'mt', chapters: 28, test: 'NT' },
  { id: 41, name: 'Marcos', abbrev: 'mc', chapters: 16, test: 'NT' },
  { id: 42, name: 'Lucas', abbrev: 'lc', chapters: 24, test: 'NT' },
  { id: 43, name: 'João', abbrev: 'jo', chapters: 21, test: 'NT' },
  { id: 44, name: 'Atos', abbrev: 'at', chapters: 28, test: 'NT' },
  { id: 45, name: 'Romanos', abbrev: 'rm', chapters: 16, test: 'NT' },
  { id: 46, name: '1 Coríntios', abbrev: '1co', chapters: 16, test: 'NT' },
  { id: 47, name: '2 Coríntios', abbrev: '2co', chapters: 13, test: 'NT' },
  { id: 48, name: 'Gálatas', abbrev: 'gl', chapters: 6, test: 'NT' },
  { id: 49, name: 'Efésios', abbrev: 'ef', chapters: 6, test: 'NT' },
  { id: 50, name: 'Filipenses', abbrev: 'fp', chapters: 4, test: 'NT' },
  { id: 51, name: 'Colossenses', abbrev: 'cl', chapters: 4, test: 'NT' },
  { id: 52, name: '1 Tessalonicenses', abbrev: '1ts', chapters: 5, test: 'NT' },
  { id: 53, name: '2 Tessalonicenses', abbrev: '2ts', chapters: 3, test: 'NT' },
  { id: 54, name: '1 Timóteo', abbrev: '1tm', chapters: 6, test: 'NT' },
  { id: 55, name: '2 Timóteo', abbrev: '2tm', chapters: 4, test: 'NT' },
  { id: 56, name: 'Tito', abbrev: 'tt', chapters: 3, test: 'NT' },
  { id: 57, name: 'Filemom', abbrev: 'fm', chapters: 1, test: 'NT' },
  { id: 58, name: 'Hebreus', abbrev: 'hb', chapters: 13, test: 'NT' },
  { id: 59, name: 'Tiago', abbrev: 'tg', chapters: 5, test: 'NT' },
  { id: 60, name: '1 Pedro', abbrev: '1pe', chapters: 5, test: 'NT' },
  { id: 61, name: '2 Pedro', abbrev: '2pe', chapters: 3, test: 'NT' },
  { id: 62, name: '1 João', abbrev: '1jo', chapters: 5, test: 'NT' },
  { id: 63, name: '2 João', abbrev: '2jo', chapters: 1, test: 'NT' },
  { id: 64, name: '3 João', abbrev: '3jo', chapters: 1, test: 'NT' },
  { id: 65, name: 'Judas', abbrev: 'jd', chapters: 1, test: 'NT' },
  { id: 66, name: 'Apocalipse', abbrev: 'ap', chapters: 22, test: 'NT' }
];

// Data local (renova exatamente às 00:00 no horário do aparelho)
const getLocalDateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// Sorteio determinístico pela data: todos recebem o mesmo tema naquele dia
const getTemaDoDia = (date = new Date()) => {
  const key = getLocalDateKey(date);
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  const indice = hash % TEMAS_DIARIOS.length;
  return TEMAS_DIARIOS[indice];
};

const normalizeSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const buildFallbackDevotional = (temaSolicitado) => ({
  tema: `${temaSolicitado}: Confiar em Deus no dia a dia`,
  textoBiblico: `“Ponha a sua vida nas mãos do Senhor, confie nele, e ele o ajudará.” — Salmos 37:5`,
  contexto: `O rei Davi já era idoso quando escreveu este salmo. Ele queria ensinar o povo a não perder a paz por causa dos problemas da vida, lembrando que Deus cuida de quem confia Nele.`,
  reflexao: `Quando passamos por momentos ligados a ${temaSolicitado.toLowerCase()}, nossa vontade costuma ser resolver tudo sozinhos e do nosso jeito. Mas a Bíblia nos lembra que não precisamos carregar esse peso sozinhos.\n\nConfiar em Deus não é fingir que os problemas não existem, mas saber que Ele está junto com a gente em cada passo. Reserve um tempinho hoje para lembrar de coisas boas que Deus já fez por você e entregue nas mãos Dele o que está tirando a sua paz.`,
  oracao: `Senhor Deus, entrego em Tuas mãos tudo o que envolve ${temaSolicitado.toLowerCase()} na minha vida. Me dá paz, força e direção para viver este dia confiando em Ti. Em nome de Jesus, amém.`
});

const parseDevotionalJson = (rawText, temaSolicitado) => {
  const cleanedText = String(rawText || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(cleanedText);
  } catch {
    const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    parsed = JSON.parse(jsonMatch[0]);
  }

  const normalized = {
    tema: parsed.tema || parsed.TEMA || temaSolicitado,
    textoBiblico: parsed.textoBiblico || parsed.TEXTO_BIBLICO || '',
    contexto: parsed.contexto || parsed.CONTEXTO || '',
    reflexao: parsed.reflexao || parsed.devocional || parsed.DEVOCIONAL || '',
    oracao: parsed.oracao || parsed.ORACAO || ''
  };

  if (normalized.textoBiblico && normalized.reflexao) return normalized;
  return null;
};

const parseExpositorJson = (rawText) => {
  const cleanedText = String(rawText || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(cleanedText);
  } catch {
    const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    parsed = JSON.parse(jsonMatch[0]);
  }

  const arr = parsed?.notas || parsed?.comentarios || parsed?.notes;
  if (!Array.isArray(arr) || arr.length === 0) return null;

  const map = {};
  for (const item of arr) {
    const vNum = Number(item?.versiculo || item?.verse);
    const comment = String(item?.comentario || item?.comment || '').trim();
    if (Number.isFinite(vNum) && vNum > 0 && comment) {
      map[String(vNum)] = comment;
    }
  }
  return Object.keys(map).length > 0 ? map : null;
};

const DEFAULT_PROJETO_RESUMO = `O TOC TOC da Alegria nasceu do desejo de compartilhar o amor de Jesus com crianças, enfermos e famílias através da alegria, da contação de histórias e do evangelismo criativo.

Atuando em hospitais, creches, escolas, orfanatos, lares de idosos e ações evangelísticas, utilizamos o sorriso e histórias bíblicas acessíveis para levar esperança, consolo e princípios cristãos a quem mais precisa. Cada visita é uma oportunidade de manifestar o Deus que vive em nós e cumprir o chamado de Cristo: “O que vocês fizeram a algum dos meus menores irmãos, a mim o fizeram” (Mateus 25:40).`;

const PROJETO_NA_INTEGRA = `Projeto Toc Toc da Alegria

Responsáveis:
Eduardo R. de Novaes
Nome artístico “Palhaço Dudu”

Tipo de projeto
Esse projeto visa a visitação em hospitais, casas de saúde, creches, escolas, orfanatos, lares de idosos, casas de famílias, casas de recuperação, entre outros, com o objetivo único da propagação do evangelho de Deus, distribuindo alegria e esperança a todos que se fazem necessário.

Texto base
”Tu me alegras, Senhor, com os teus feitos; as obras das tuas mãos levam-me a cantar de alegria” Sl 92:4

Justificativa
"O Rei responderá: ‘Digo-lhes a verdade: o que vocês fizeram a algum dos meus menores irmãos, a mim o fizeram’. Mateus 25:40
Sentimos em nossos corações cheios da Alegria de Deus, a necessidade de compartilhar isso com os outros, e seguindo acima de tudo a ordenança de Jesus. “MC 16:15”

Objetivo
Levar a alegria de Deus através de brincadeiras, diversão, de uma forma descontraída, para que os menos amparados, esquecidos, enfermos, entre outros, possam ter contato com a palavra de Deus, e sentir esperança em suas vidas. Entendemos que através de nossa alegria podemos mostrar as pessoas o Deus que vive em nós.

Local
O projeto tem como foco, através de nossos voluntários atingir os hospitais, postos de saúde, lares de idosos, creches, orfanatos, escolas, casas de famílias, dando suporte também em dias de recreação, EBF’s, comemoração em igrejas entre outros lugares que possivelmente venham a ter pessoas enfermas, tristes e desenganadas de suas próprias vidas, ou em condições de falta de esperança, esquecidas ou não, também em ajuntamentos onde possam ser expressada a alegria, visando trazer esperança em um Deus que pode salvar.

Programa
O projeto alegria em seu conteúdo programático abrange voluntários em comunhão plena com Deus e membros ativos de uma igreja local, utilizando-se de fantasias de palhaços ou não, e usando de nossos talentos interpretativos, em busca de um sorriso mediante a propagação do evangelho através de nossas vidas. Entendemos que a visitação em hospital, casas de saúde, creches, orfanatos, asilos ou lares de descanso, entre outros não especificados, são lugares onde pessoas precisam ser alcançadas para Cristo.
O programa visa também uma parceria com outros projetos locais com intuito semelhante, para que possamos juntos e com maior força, propagar o evangelho a todas as pessoas, sendo o projeto com finalidade duradoura sem prazo de encerramento previsto, até que seja alcançado o objetivo.
O projeto Toc Toc da alegria se incumbirá através de sua liderança e em parceria com a Igreja local, buscar, capacitar, e orientar os voluntários através de treinamentos, a levar as pessoas o amor de Cristo que transborda em nossas vidas, de forma divertida, e sempre de acordo com a palavra de Deus.
Os voluntários podem ou não estar caracterizados como palhaços ou fantasiadas, desde que aprovado pela liderança.
O Projeto alegria é uma iniciativa sem fins lucrativos, totalmente mantida e sustentada pelos seus voluntários e sem sede própria, onde cada um será responsável por seus materiais utilizados durante a execução das atividades voluntárias.
Os treinamentos ainda serão definidos quanto as formas, os dias, hora e local para ingresso dos voluntários no projeto. Para isso será criado um adendo a este documento, que poderá ser alterado sempre de acordo com a necessidade ou disponibilidade, ou até mesmo por decisão da direção deste projeto.

A Direção
O projeto será dirigido e liderado pelo fundador Eduardo Rodrigues de Novaes e em parceria com outros colaboradores do projeto que poderá ou não ser alterado mediante a criação de um estatuto.

Das restrições e exigências
Os voluntários deverão:
- Estar em plena comunhão com Deus
- Ser membro ativo de uma Igreja evangélica reconhecida pela liderança
- Estar comprometido em oração pelas obras do projeto
- Sentir em seu coração o chamado missionário
- Ser uma pessoa apaixonada por missões
- Estar comprometido com o objetivo deste projeto
- O voluntário deverá conhecer a palavra de Deus, e estar sujeito a mesma.
- Estar disposto a se capacitar de acordo com as exigências do projeto
- Seguir a liderança em suas definições quanto as regras de conduta estipuladas
- Será expressamente proibido a proclamação de outro evangelho que não seja o de Cristo Jesus de acordo com a doutrina da Igreja definida
- Os voluntários deverão ser maiores de 18 anos ou estarem acompanhados por um responsável para execução de seus trabalhos.
- O voluntário deverá estar comprometido a obedecer às regras do local escolhido para obra, de acordo com suas normas e costumes.
- O voluntário deverá respeitar as decisões da liderança.
- O voluntário poderá ser impedido de exercer a função em nome do Projeto Toc toc de Alegria caso não esteja dentro das regras exigidas neste projeto.
- Para acessar alguns locais poderá ser exigido carteira de capelão, assim é recomendado que o voluntario tenha realizado curso de capelania.`;

const compressImage = (file, maxWidth = 800, quality = 0.72) => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  });
};

const safeSetItem = (key, value) => {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    console.warn('Limite de armazenamento atingido:', e);
    return false;
  }
};

// Normaliza diferentes formatos comuns de Bíblia JSON em português
const extractVersesFromJson = (bibleJson, bookIdx, chapterNum) => {
  if (!bibleJson || !Array.isArray(bibleJson)) return [];
  const bookObj = bibleJson[bookIdx];
  if (!bookObj) return [];
  const chapterArr = bookObj.chapters?.[chapterNum - 1];
  if (!Array.isArray(chapterArr)) return [];

  return chapterArr.map((item, idx) => {
    if (typeof item === 'string') {
      return { verse: idx + 1, text: item.trim() };
    }
    return {
      verse: Number(item?.verse || idx + 1),
      text: String(item?.text || '').trim()
    };
  });
};

// Fetch com timeout para nunca deixar o app travado em "pensando"
const fetchWithTimeout = async (url, options = {}, timeoutMs = 15000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

export default function App() {
  const [activeTab, setActiveTab] = useState('devocional'); // 'devocional' | 'biblia' | 'projeto' | 'config' | 'master'
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('veritas_dark') === 'true');
  const [zoomLevel, setZoomLevel] = useState(() => localStorage.getItem('veritas_zoom') || '100');
  const [logoClicks, setLogoClicks] = useState(0);
  const [showMasterAuth, setShowMasterAuth] = useState(false);
  const [masterPassInput, setMasterPassInput] = useState('');
  const [cloudConnected, setCloudConnected] = useState(false);

  const [masterPin, setMasterPin] = useState(() => localStorage.getItem('veritas_pin') || '1234');
  const [brasaoImg, setBrasaoImg] = useState(() => localStorage.getItem('veritas_brasao') || '/brasao-leao.png');
  const [toctocLogoImg, setToctocLogoImg] = useState(() => localStorage.getItem('veritas_toctoc_logo') || '/logo-toctoc.PNG');
  // Versão usada exclusivamente no leitor da Bíblia
  const [bibleVersion, setBibleVersion] = useState(() => localStorage.getItem('veritas_bible_version') || 'NVI');

  // Estados da Bíblia Completa + Comparação em abas
  const [bibleBookIndex, setBibleBookIndex] = useState(() => {
    const saved = Number(localStorage.getItem('veritas_bible_book_idx'));
    return Number.isFinite(saved) && saved >= 0 && saved < BIBLE_BOOKS.length ? saved : 42; // João como padrão
  });
  const [bibleChapter, setBibleChapter] = useState(() => {
    const saved = Number(localStorage.getItem('veritas_bible_chapter'));
    return Number.isFinite(saved) && saved >= 1 ? saved : 1;
  });
  const [selectedVerse, setSelectedVerse] = useState(null);
  const [bibleVerses, setBibleVerses] = useState([]);
  const [bibleLoading, setBibleLoading] = useState(false);
  const [bibleError, setBibleError] = useState('');
  const bibleTopRef = useRef(null);
  const localBibleCacheRef = useRef({});
  const expositorRequestIdRef = useRef(0);

  // Comparação entre duas versões da Bíblia
  const [isComparing, setIsComparing] = useState(false);
  const [showComparePicker, setShowComparePicker] = useState(false);
  const [compareVersion, setCompareVersion] = useState('KJA');
  const [compareActiveTab, setCompareActiveTab] = useState('primary'); // 'primary' | 'secondary'
  const [compareVerses, setCompareVerses] = useState([]);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState('');

  // Modo Expositor (2 expositores protestantes + cache no Firebase)
  const [isExpositorOpen, setIsExpositorOpen] = useState(false);
  const [showExpositorPicker, setShowExpositorPicker] = useState(false);
  const [expositorStyleId, setExpositorStyleId] = useState('devocional'); // 'devocional' | 'historico'
  const [expositorActiveTab, setExpositorActiveTab] = useState('bible'); // 'bible' | 'expositor'
  const [expositorNotes, setExpositorNotes] = useState({});
  const [expositorLoading, setExpositorLoading] = useState(false);
  const [expositorError, setExpositorError] = useState('');

  // Marca-texto (3 cores: yellow, blue, green) salvo no aparelho
  const [highlights, setHighlights] = useState(() => {
    try {
      const saved = localStorage.getItem('veritas_highlights');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [activeDevHighlightTarget, setActiveDevHighlightTarget] = useState(null);

  const [projectTitle, setProjectTitle] = useState(() => localStorage.getItem('veritas_proj_title') || 'Projeto TOC TOC da Alegria');
  const [projectSubtitle, setProjectSubtitle] = useState(() => localStorage.getItem('veritas_proj_subtitle') || 'Idealizador: Eduardo Rodrigues de Novaes (“Palhaço Dudu”)');
  const [projectSummary, setProjectSummary] = useState(() => localStorage.getItem('veritas_proj_summary') || DEFAULT_PROJETO_RESUMO);
  const [projectFullText, setProjectFullText] = useState(() => localStorage.getItem('veritas_proj_full') || PROJETO_NA_INTEGRA);

  const [userProfile, setUserProfile] = useState(() => {
    const saved = localStorage.getItem('veritas_user');
    return saved ? JSON.parse(saved) : {
      nome: '',
      nascimento: '',
      igreja: '',
      email: '',
      faixaEtaria: 'Adulto (18+ anos)',
      status: 'trial',
      expiraEm: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]
    };
  });

  const [billingEnabled, setBillingEnabled] = useState(() => localStorage.getItem('veritas_billing') === 'true');
  const [annualPrice, setAnnualPrice] = useState(() => localStorage.getItem('veritas_price') || '29,90');
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('veritas_apikey') || '');
  const [groqApiKey, setGroqApiKey] = useState(() => localStorage.getItem('veritas_groq_apikey') || '');
  const [systemPrompt, setSystemPrompt] = useState(() => localStorage.getItem('veritas_prompt') || DEFAULT_PROMPT);
  const [membersList, setMembersList] = useState(() => {
    const saved = localStorage.getItem('veritas_members');
    return saved ? JSON.parse(saved) : [];
  });

  const [gallery, setGallery] = useState(() => {
    try {
      const saved = localStorage.getItem('toctoc_gallery');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [newPhotoCaption, setNewPhotoCaption] = useState('');
  const [showFullProject, setShowFullProject] = useState(false);

  const [selectedTheme, setSelectedTheme] = useState(() => `${getTemaDoDia()} (Hoje)`);
  const [customThemeInput, setCustomThemeInput] = useState('');
  const [pendingCustomTheme, setPendingCustomTheme] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingSeconds, setLoadingSeconds] = useState(0);
  const [devotionalNotice, setDevotionalNotice] = useState('');
  const requestIdRef = useRef(0);
  const autoLoadedDateRef = useRef('');
  const cloudUsedHistoryRef = useRef([]);
  const [devotional, setDevotional] = useState({
    tema: 'A Verdade que Liberta o Coração',
    textoBiblico: '“Se vocês continuarem a obedecer aos meus ensinamentos, serão, de fato, meus discípulos e conhecerão a verdade, e a verdade os libertará.” — João 8:31-32',
    contexto: 'Jesus estava conversando com um grupo de pessoas no pátio do Templo, em Jerusalém. Algumas delas tinham começado a acreditar nele, mas ainda achavam que só por seguirem tradições antigas já estavam livres de todo problema espiritual.',
    reflexao: 'Às vezes achamos que conhecer informações sobre Deus é o mesmo que caminhar com Ele todos os dias. Mas Jesus mostra que a verdadeira liberdade vem de colocar em prática, aos poucos, o que Ele nos ensina.\n\nQuando lemos a Bíblia e tentamos viver o que ela diz, nossa mente fica mais leve. A ansiedade, o medo e a vontade de controlar tudo perdem força, porque passamos a confiar em um Deus que cuida de nós.\n\nTire estes minutos de pausa para respirar fundo, deixar as preocupações de lado por um instante e deixar a Palavra de Deus trazer paz e direção simples para o seu dia.',
    oracao: 'Senhor Jesus, obrigado pela Tua Palavra que me guia. Me ajuda a colocar em prática o que aprendi hoje e a descansar o meu coração em Ti. Em Teu nome, amém.'
  });
  const [userNotes, setUserNotes] = useState('');
  const [copiedMsg, setCopiedMsg] = useState('');

  // Contador de segundos enquanto o devocional é preparado
  useEffect(() => {
    if (!loading) {
      setLoadingSeconds(0);
      return;
    }
    setLoadingSeconds(0);
    const interval = setInterval(() => {
      setLoadingSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [loading]);

  // Salva marca-texto no aparelho
  useEffect(() => {
    safeSetItem('veritas_highlights', JSON.stringify(highlights));
  }, [highlights]);

  const setHighlightColor = (key, colorId) => {
    setHighlights((prev) => {
      const next = { ...prev };
      if (!colorId || next[key] === colorId) {
        delete next[key];
      } else {
        next[key] = colorId;
      }
      return next;
    });
  };

  // Instalador Nativo (acionado apenas dentro de Perfil & Ajustes)
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installStatus, setInstallStatus] = useState('');

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    setIsStandalone(standalone);

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
      setInstallStatus('Aplicativo instalado com sucesso!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Sincronização em tempo real com Firebase Firestore (Nuvem)
  useEffect(() => {
    const settingsRef = doc(db, 'veritas_settings', 'global');
    const unsubSettings = onSnapshot(
      settingsRef,
      (snapshot) => {
        setCloudConnected(true);
        if (snapshot.exists()) {
          const data = snapshot.data();
          if (data.apiKey !== undefined) setApiKey(data.apiKey);
          if (data.groqApiKey !== undefined) setGroqApiKey(data.groqApiKey);
          if (data.systemPrompt !== undefined) setSystemPrompt(data.systemPrompt);
          if (data.billingEnabled !== undefined) setBillingEnabled(data.billingEnabled);
          if (data.annualPrice !== undefined) setAnnualPrice(data.annualPrice);
          if (data.masterPin !== undefined) setMasterPin(data.masterPin);
          if (data.brasaoImg) setBrasaoImg(data.brasaoImg);
          if (data.toctocLogoImg) setToctocLogoImg(data.toctocLogoImg);
          if (data.projectTitle !== undefined) setProjectTitle(data.projectTitle);
          if (data.projectSubtitle !== undefined) setProjectSubtitle(data.projectSubtitle);
          if (data.projectSummary !== undefined) setProjectSummary(data.projectSummary);
          if (data.projectFullText !== undefined) setProjectFullText(data.projectFullText);
          if (Array.isArray(data.usedVerses365)) {
            cloudUsedHistoryRef.current = data.usedVerses365;
          }
        }
      },
      (error) => {
        console.error('Erro ao conectar Firestore:', error);
        setCloudConnected(false);
      }
    );

    const photosQuery = query(collection(db, 'veritas_photos'), orderBy('createdAt', 'desc'));
    const unsubPhotos = onSnapshot(photosQuery, (snapshot) => {
      if (!snapshot.empty) {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          url: d.data().imageUrl,
          caption: d.data().caption
        }));
        setGallery(list);
      }
    });

    const usersQuery = query(collection(db, 'veritas_users'), orderBy('createdAt', 'desc'));
    const unsubUsers = onSnapshot(usersQuery, (snapshot) => {
      if (!snapshot.empty) {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setMembersList(list);

        const saved = localStorage.getItem('veritas_user');
        if (saved) {
          const parsed = JSON.parse(saved);
          const cloudMatch = list.find(
            (m) => m.email && parsed.email && m.email.toLowerCase() === parsed.email.toLowerCase()
          );
          if (cloudMatch) {
            setUserProfile((prev) => ({
              ...prev,
              ...cloudMatch
            }));
          }
        }
      }
    });

    return () => {
      unsubSettings();
      unsubPhotos();
      unsubUsers();
    };
  }, []);

  const syncSettingsToCloud = async (partial) => {
    try {
      await setDoc(doc(db, 'veritas_settings', 'global'), partial, { merge: true });
      setCloudConnected(true);
    } catch (e) {
      console.error('Erro ao salvar configurações na nuvem:', e);
    }
  };

  useEffect(() => {
    safeSetItem('veritas_dark', darkMode);
    if (darkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [darkMode]);

  useEffect(() => {
    safeSetItem('veritas_zoom', zoomLevel);
    document.documentElement.style.fontSize = '100%';
  }, [zoomLevel]);

  useEffect(() => {
    safeSetItem('veritas_user', JSON.stringify(userProfile));
  }, [userProfile]);

  useEffect(() => {
    safeSetItem('veritas_bible_version', bibleVersion);
    safeSetItem('veritas_bible_book_idx', String(bibleBookIndex));
    safeSetItem('veritas_bible_chapter', String(bibleChapter));
    safeSetItem('veritas_billing', billingEnabled);
    safeSetItem('veritas_price', annualPrice);
    safeSetItem('veritas_apikey', apiKey);
    safeSetItem('veritas_groq_apikey', groqApiKey);
    safeSetItem('veritas_prompt', systemPrompt);
    safeSetItem('veritas_pin', masterPin);
    safeSetItem('veritas_members', JSON.stringify(membersList));
    safeSetItem('veritas_proj_title', projectTitle);
    safeSetItem('veritas_proj_subtitle', projectSubtitle);
    safeSetItem('veritas_proj_summary', projectSummary);
    safeSetItem('veritas_proj_full', projectFullText);
  }, [bibleVersion, bibleBookIndex, bibleChapter, billingEnabled, annualPrice, apiKey, groqApiKey, systemPrompt, masterPin, membersList, projectTitle, projectSubtitle, projectSummary, projectFullText]);

  useEffect(() => {
    safeSetItem('toctoc_gallery', JSON.stringify(gallery));
  }, [gallery]);

  // Busca versículos de qualquer versão (reaproveitado pela aba principal e pela aba de comparação)
  const fetchBibleChapterVerses = async (bookIdx, chapterNum, versionCode) => {
    const book = BIBLE_BOOKS[bookIdx] || BIBLE_BOOKS[0];
    const ver = (versionCode || 'NVI').toUpperCase();
    const fileKey = ver.toLowerCase();

    if (localBibleCacheRef.current[fileKey]) {
      const versesFromMem = extractVersesFromJson(
        localBibleCacheRef.current[fileKey],
        bookIdx,
        chapterNum
      );
      if (versesFromMem.length > 0) return versesFromMem;
    }

    const localRes = await fetchWithTimeout(`/${fileKey}.json`, {}, 15000);
    if (localRes.ok) {
      const contentType = localRes.headers.get('content-type') || '';
      if (contentType.includes('application/json') || contentType.includes('text/plain')) {
        const fullJson = await localRes.json();
        localBibleCacheRef.current[fileKey] = fullJson;
        const verses = extractVersesFromJson(fullJson, bookIdx, chapterNum);
        if (verses.length > 0) return verses;
      }
    }

    const chapterCacheKey = `veritas_bible_cache_${ver}_${book.id}_${chapterNum}`;
    const cached = localStorage.getItem(chapterCacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }

    const bollsMap = { NVI: 'NVIPT', KJA: 'KJA', AA: 'ARA', ACF: 'ACF', NTLH: 'NTLH', NVT: 'NVT' };
    const bollsVer = bollsMap[ver] || ver;
    const bollsRes = await fetchWithTimeout(
      `https://bolls.life/get-text/${bollsVer}/${book.id}/${chapterNum}/`,
      {},
      15000
    );
    if (bollsRes.ok) {
      const data = await bollsRes.json();
      if (Array.isArray(data) && data.length > 0) {
        const formatted = data.map((v) => ({
          verse: Number(v.verse),
          text: String(v.text || '').replace(/<[^>]+>/g, '').trim()
        }));
        safeSetItem(chapterCacheKey, JSON.stringify(formatted));
        return formatted;
      }
    }

    throw new Error(`Arquivo /public/${fileKey}.json não encontrado.`);
  };

  const loadBibleChapter = async (bookIdx, chapterNum, versionOverride = null) => {
    const book = BIBLE_BOOKS[bookIdx] || BIBLE_BOOKS[0];
    const ver = (versionOverride || bibleVersion).toUpperCase();
    setBibleError('');
    setSelectedVerse(null);
    setBibleVerses([]);
    setExpositorNotes({});
    setBibleLoading(true);
    try {
      const verses = await fetchBibleChapterVerses(bookIdx, chapterNum, ver);
      setBibleVerses(verses);
    } catch (err) {
      console.error('Erro ao carregar Bíblia:', err);
      setBibleVerses([]);
      setBibleError(
        `Não foi possível carregar ${book.name} ${chapterNum} (${ver}). Verifique se o arquivo "${ver.toLowerCase()}.json" está salvo dentro da pasta public/.`
      );
    } finally {
      setBibleLoading(false);
    }
  };

  const loadCompareChapter = async (bookIdx, chapterNum, versionCode) => {
    const book = BIBLE_BOOKS[bookIdx] || BIBLE_BOOKS[0];
    setCompareError('');
    setCompareLoading(true);
    try {
      const verses = await fetchBibleChapterVerses(bookIdx, chapterNum, versionCode);
      setCompareVerses(verses);
    } catch (err) {
      console.error('Erro ao carregar versão de comparação:', err);
      setCompareVerses([]);
      setCompareError(
        `Não foi possível carregar ${book.name} ${chapterNum} (${versionCode}). Verifique se "${versionCode.toLowerCase()}.json" está em public/.`
      );
    } finally {
      setCompareLoading(false);
    }
  };

  // Carrega ou gera comentários do Modo Expositor (cache local -> Firebase -> Groq -> Gemini)
  const loadExpositorNotes = async (bookIdx, chapterNum, styleId, versesToExplain) => {
    if (!versesToExplain || versesToExplain.length === 0) return;
    const book = BIBLE_BOOKS[bookIdx] || BIBLE_BOOKS[0];
    const styleObj = EXPOSITOR_STYLES.find((s) => s.id === styleId) || EXPOSITOR_STYLES[0];
    const docId = `${book.id}_${chapterNum}_${styleId}`;
    const localKey = `veritas_exp_v2_${docId}`;
    const currentExpRequestId = ++expositorRequestIdRef.current;

    setExpositorError('');
    setExpositorNotes({});
    setExpositorLoading(true);

    try {
      // 1) Cache local (instantâneo)
      const localCached = localStorage.getItem(localKey);
      if (localCached) {
        try {
          const parsedLocal = JSON.parse(localCached);
          if (parsedLocal && Object.keys(parsedLocal).length > 0) {
            if (currentExpRequestId !== expositorRequestIdRef.current) return;
            setExpositorNotes(parsedLocal);
            setExpositorLoading(false);
            return;
          }
        } catch {
          localStorage.removeItem(localKey);
        }
      }

      // 2) Cache na nuvem (Firebase Firestore)
      try {
        const expRef = doc(db, 'veritas_expositor', docId);
        const expSnap = await getDoc(expRef);
        if (currentExpRequestId !== expositorRequestIdRef.current) return;
        if (expSnap.exists()) {
          const cloudNotes = expSnap.data()?.notes;
          if (cloudNotes && Object.keys(cloudNotes).length > 0) {
            setExpositorNotes(cloudNotes);
            safeSetItem(localKey, JSON.stringify(cloudNotes));
            setExpositorLoading(false);
            return;
          }
        }
      } catch (cloudErr) {
        console.warn('Sem cache de expositor no Firebase ainda:', cloudErr);
      }

      const cleanGroqKey = (groqApiKey || '').trim();
      const cleanGeminiKey = (apiKey || '').trim();

      if (!cleanGroqKey && !cleanGeminiKey) {
        if (currentExpRequestId !== expositorRequestIdRef.current) return;
        setExpositorError('Configure a chave da Groq ou do Gemini no Painel Mestre para gerar as exposições.');
        setExpositorLoading(false);
        return;
      }

      const versesText = versesToExplain
        .map((v) => `${v.verse}. ${v.text}`)
        .join('\n');

      const userPrompt = `Faça uma exposição bíblica evangélica protestante versículo por versículo de ${book.name} ${chapterNum} (usando o texto abaixo como base fiel).

TEXTO BÍBLICO (${bibleVersion}):
${versesText}

Responda EXATAMENTE neste formato JSON válido:
{
  "notas": [
    { "versiculo": 1, "comentario": "..." }
  ]
}`;

      let generatedNotes = null;

      // Tentativa 1: Groq (mais rápida e estável) com temperatura baixa (0.25)
      if (cleanGroqKey) {
        try {
          const groqRes = await fetchWithTimeout(
            'https://api.groq.com/openai/v1/chat/completions',
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${cleanGroqKey}`
              },
              body: JSON.stringify({
                model: 'openai/gpt-oss-120b',
                temperature: 0.25,
                response_format: { type: 'json_object' },
                messages: [
                  { role: 'system', content: styleObj.systemPrompt },
                  { role: 'user', content: userPrompt }
                ]
              })
            },
            25000
          );
          const groqJson = await groqRes.json();
          const groqText = groqJson?.choices?.[0]?.message?.content;
          if (groqRes.ok && groqText) {
            generatedNotes = parseExpositorJson(groqText);
          }
        } catch (err) {
          console.warn('Groq indisponível para Expositor:', err);
        }
      }

      // Tentativa 2: Gemini (backup)
      if (!generatedNotes && cleanGeminiKey && currentExpRequestId === expositorRequestIdRef.current) {
        try {
          const res = await fetchWithTimeout(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${cleanGeminiKey}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: styleObj.systemPrompt }] },
                contents: [{ parts: [{ text: userPrompt }] }],
                generationConfig: {
                  responseMimeType: 'application/json',
                  temperature: 0.25
                }
              })
            },
            20000
          );
          const json = await res.json();
          const candidateText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (res.ok && candidateText) {
            generatedNotes = parseExpositorJson(candidateText);
          }
        } catch (err) {
          console.warn('Gemini indisponível para Expositor:', err);
        }
      }

      if (currentExpRequestId !== expositorRequestIdRef.current) return;

      if (!generatedNotes) {
        setExpositorError('Não foi possível gerar a exposição agora. Tente novamente em instantes.');
        setExpositorLoading(false);
        return;
      }

      setExpositorNotes(generatedNotes);
      safeSetItem(localKey, JSON.stringify(generatedNotes));

      // Salva no Firebase para que todos os usuários leiam instantaneamente
      try {
        await setDoc(doc(db, 'veritas_expositor', docId), {
          book: book.name,
          bookId: book.id,
          chapter: chapterNum,
          styleId,
          notes: generatedNotes,
          createdAt: new Date().toISOString()
        });
      } catch (saveErr) {
        console.warn('Erro ao salvar expositor no Firebase:', saveErr);
      }
    } catch (err) {
      if (currentExpRequestId !== expositorRequestIdRef.current) return;
      console.error('Erro ao carregar Expositor:', err);
      setExpositorError('Erro ao carregar os comentários expositivos.');
    } finally {
      if (currentExpRequestId === expositorRequestIdRef.current) {
        setExpositorLoading(false);
      }
    }
  };

  useEffect(() => {
    if (activeTab === 'biblia') {
      loadBibleChapter(bibleBookIndex, bibleChapter, bibleVersion);
    }
  }, [activeTab, bibleBookIndex, bibleChapter, bibleVersion]);

  useEffect(() => {
    if (activeTab === 'biblia' && isComparing) {
      loadCompareChapter(bibleBookIndex, bibleChapter, compareVersion);
    }
  }, [activeTab, isComparing, bibleBookIndex, bibleChapter, compareVersion]);

  useEffect(() => {
    if (
      activeTab === 'biblia' &&
      isExpositorOpen &&
      expositorActiveTab === 'expositor' &&
      !bibleLoading &&
      bibleVerses.length > 0
    ) {
      loadExpositorNotes(bibleBookIndex, bibleChapter, expositorStyleId, bibleVerses);
    }
  }, [activeTab, isExpositorOpen, expositorActiveTab, expositorStyleId, bibleBookIndex, bibleChapter, bibleVerses, bibleLoading]);

  const scrollToVerse = (verseNum) => {
    setSelectedVerse(verseNum);
    setTimeout(() => {
      const el = document.getElementById(`bible-verse-${verseNum}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const goPrevChapter = () => {
    if (bibleChapter > 1) {
      setBibleChapter(bibleChapter - 1);
    } else if (bibleBookIndex > 0) {
      const prevBookIdx = bibleBookIndex - 1;
      setBibleBookIndex(prevBookIdx);
      setBibleChapter(BIBLE_BOOKS[prevBookIdx].chapters);
    }
    setTimeout(() => {
      bibleTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const goNextChapter = () => {
    const currentBook = BIBLE_BOOKS[bibleBookIndex];
    if (bibleChapter < currentBook.chapters) {
      setBibleChapter(bibleChapter + 1);
    } else if (bibleBookIndex < BIBLE_BOOKS.length - 1) {
      const nextBookIdx = bibleBookIndex + 1;
      setBibleBookIndex(nextBookIdx);
      setBibleChapter(1);
    }
    setTimeout(() => {
      bibleTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleLogoTap = () => {
    const next = logoClicks + 1;
    if (next >= 5) {
      setLogoClicks(0);
      setShowMasterAuth(true);
    } else {
      setLogoClicks(next);
      setTimeout(() => setLogoClicks(0), 3000);
    }
  };

  const verifyMasterPin = (e) => {
    e.preventDefault();
    if (masterPassInput === masterPin) {
      setShowMasterAuth(false);
      setMasterPassInput('');
      setActiveTab('master');
    } else {
      alert('Senha mestre incorreta.');
    }
  };

  const handleBrandImageUpload = async (e, type) => {
    const file = e.target.files[0];
    if (!file) return;
    const compressed = await compressImage(file, 400, 0.85);
    if (type === 'brasao') {
      setBrasaoImg(compressed);
      safeSetItem('veritas_brasao', compressed);
      syncSettingsToCloud({ brasaoImg: compressed });
    } else {
      setToctocLogoImg(compressed);
      safeSetItem('veritas_toctoc_logo', compressed);
      syncSettingsToCloud({ toctocLogoImg: compressed });
    }
  };

  // Devocional sempre na versão fixa NTLH, com Gemini + reserva gratuita Groq
  const generateDevotional = async (temaSolicitado, duracao = 'Hoje', isCustom = false) => {
    const versaoDevocional = 'NTLH';
    const todayStr = getLocalDateKey();

    if (isCustom) {
      const lastCustomDate = localStorage.getItem('veritas_last_custom_date');
      if (lastCustomDate === todayStr) {
        alert('Você já gerou o seu Tema Exclusivo de hoje. Amanhã você poderá criar um novo tema livre!');
        return;
      }
    }

    const themeSlug = normalizeSlug(temaSolicitado);
    const cacheKey = `veritas_cache_${todayStr}_${themeSlug}_${versaoDevocional}`;
    const cloudDocId = `${todayStr}_${themeSlug}`;

    setDevotionalNotice('');
    setActiveDevHighlightTarget(null);

    // 1) Cache local (instantâneo)
    if (!isCustom) {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        try {
          const parsedCache = JSON.parse(cached);
          if (parsedCache?.textoBiblico && parsedCache?.reflexao) {
            setDevotional(parsedCache);
            setSelectedTheme(`${temaSolicitado} (${duracao})`);
            setPendingCustomTheme('');
            return;
          }
          localStorage.removeItem(cacheKey);
        } catch {
          localStorage.removeItem(cacheKey);
        }
      }
    }

    const currentRequestId = ++requestIdRef.current;
    setLoading(true);
    setPendingCustomTheme('');

    try {
      // 2) Busca na nuvem (Firebase Firestore) — garante que todos leiam o mesmo devocional do dia
      if (!isCustom) {
        try {
          const dailyRef = doc(db, 'veritas_daily', cloudDocId);
          const dailySnap = await getDoc(dailyRef);
          if (currentRequestId !== requestIdRef.current) return;
          if (dailySnap.exists()) {
            const cloudData = dailySnap.data();
            if (cloudData?.textoBiblico && cloudData?.reflexao) {
              const cloudDevotional = {
                tema: cloudData.tema || temaSolicitado,
                textoBiblico: cloudData.textoBiblico,
                contexto: cloudData.contexto || '',
                reflexao: cloudData.reflexao,
                oracao: cloudData.oracao || ''
              };
              setDevotional(cloudDevotional);
              setSelectedTheme(`${temaSolicitado} (${duracao})`);
              safeSetItem(cacheKey, JSON.stringify(cloudDevotional));
              setLoading(false);
              return;
            }
          }
        } catch (cloudErr) {
          console.warn('Sem resposta do cache na nuvem, gerando via IA...', cloudErr);
        }
      }

      const cleanGeminiKey = (apiKey || '').trim();
      const cleanGroqKey = (groqApiKey || '').trim();

      if (!cleanGeminiKey && !cleanGroqKey) {
        await new Promise((r) => setTimeout(r, 400));
        if (currentRequestId !== requestIdRef.current) return;

        const fallback = buildFallbackDevotional(temaSolicitado);
        setDevotional(fallback);
        setSelectedTheme(`${temaSolicitado} (${duracao})`);
        if (!isCustom) safeSetItem(cacheKey, JSON.stringify(fallback));
        if (isCustom) safeSetItem('veritas_last_custom_date', todayStr);
        setLoading(false);
        return;
      }

      let localHistory = [];
      try {
        localHistory = JSON.parse(localStorage.getItem('veritas_used_365') || '[]');
      } catch {
        localHistory = [];
      }
      const mergedHistory = Array.from(
        new Set([...(cloudUsedHistoryRef.current || []), ...localHistory])
      ).slice(-365);

      const fullUserPrompt = `Gere um devocional cristão evangélico ESTRITAMENTE sobre o tema abaixo.
Tema Obrigatório: ${temaSolicitado}
Versão Bíblica Obrigatória: ${versaoDevocional}
Duração do Plano: ${duracao}
Faixa Etária: ${userProfile.faixaEtaria}
Estilo de escrita: Use linguagem SIMPLES, clara, acolhedora e do dia a dia, sem palavras difíceis ou termos teológicos complicados. Mantenha o tamanho de leitura de aproximadamente 10 minutos.
Passagens já usadas nos últimos 365 dias (NÃO REPETIR): ${mergedHistory.slice(-60).join(', ')}

Responda EXATAMENTE neste formato JSON válido, preenchendo TODOS os 5 campos sem deixar nenhum vazio:
{
  "tema": "...",
  "textoBiblico": "...",
  "contexto": "...",
  "reflexao": "...",
  "oracao": "..."
}`;

      let normalized = null;

      // Tentativa 1: Gemini (timeout curto de 12s para passar rápido para a Groq se houver pico)
      if (cleanGeminiKey) {
        const modelsToTry = ['gemini-3.8-flash'];
        for (const modelName of modelsToTry) {
          if (currentRequestId !== requestIdRef.current) return;
          try {
            const res = await fetchWithTimeout(
              `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${cleanGeminiKey}`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  systemInstruction: { parts: [{ text: systemPrompt }] },
                  contents: [{ parts: [{ text: fullUserPrompt }] }],
                  generationConfig: { responseMimeType: 'application/json' }
                })
              },
              12000
            );

            const json = await res.json();
            if (res.ok && json?.candidates?.[0]?.content?.parts?.[0]?.text) {
              const parsed = parseDevotionalJson(
                json.candidates[0].content.parts[0].text,
                temaSolicitado
              );
              if (parsed) {
                normalized = parsed;
                break;
              }
            }
          } catch {
            // Segue direto para o provedor reserva (Groq)
          }
        }
      }

      // Tentativa 2: Groq (reserva gratuita e muito rápida)
      if (!normalized && cleanGroqKey && currentRequestId === requestIdRef.current) {
        try {
          const groqRes = await fetchWithTimeout(
            'https://api.groq.com/openai/v1/chat/completions',
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${cleanGroqKey}`
              },
              body: JSON.stringify({
                model: 'openai/gpt-oss-120b',
                temperature: 0.7,
                response_format: { type: 'json_object' },
                messages: [
                  { role: 'system', content: systemPrompt },
                  { role: 'user', content: fullUserPrompt }
                ]
              })
            },
            20000
          );

          const groqJson = await groqRes.json();
          const groqText = groqJson?.choices?.[0]?.message?.content;
          if (groqRes.ok && groqText) {
            const parsedGroq = parseDevotionalJson(groqText, temaSolicitado);
            if (parsedGroq) {
              normalized = parsedGroq;
            }
          }
        } catch (groqErr) {
          console.warn('Groq também indisponível no momento:', groqErr);
        }
      }

      if (currentRequestId !== requestIdRef.current) return;

      if (!normalized) {
        // Contingência amigável: nunca exibe erro técnico travando a tela
        const fallback = buildFallbackDevotional(temaSolicitado);
        setDevotional(fallback);
        setSelectedTheme(`${temaSolicitado} (${duracao})`);
        setDevotionalNotice('Os servidores estão com alta demanda agora. Exibimos uma reflexão pronta — você pode tentar gerar novamente em instantes.');
        return;
      }

      setDevotional(normalized);
      setSelectedTheme(`${temaSolicitado} (${duracao})`);

      // 3) Salva no cache local e na nuvem (para que todos os usuários leiam o mesmo devocional hoje)
      try {
        const updatedHistory = Array.from(
          new Set([...mergedHistory, normalized.textoBiblico])
        ).slice(-365);
        safeSetItem('veritas_used_365', JSON.stringify(updatedHistory));
        cloudUsedHistoryRef.current = updatedHistory;

        if (!isCustom) {
          safeSetItem(cacheKey, JSON.stringify(normalized));
          await setDoc(doc(db, 'veritas_daily', cloudDocId), {
            ...normalized,
            temaSolicitado,
            date: todayStr,
            version: versaoDevocional,
            createdAt: new Date().toISOString()
          });
        }
        if (isCustom) {
          safeSetItem('veritas_last_custom_date', todayStr);
        }
        syncSettingsToCloud({ usedVerses365: updatedHistory });
      } catch (saveErr) {
        console.warn('Erro ao salvar histórico/devocional na nuvem:', saveErr);
      }
    } catch (err) {
      if (currentRequestId !== requestIdRef.current) return;
      console.error('Erro na geração do devocional:', err);
      const fallback = buildFallbackDevotional(temaSolicitado);
      setDevotional(fallback);
      setSelectedTheme(`${temaSolicitado} (${duracao})`);
      setDevotionalNotice('Não foi possível conectar agora. Exibimos uma reflexão pronta para não interromper seu momento com Deus.');
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  };

  // Carregamento automático diário às 00:00 (horário local) usando a lista ampla de TEMAS_DIARIOS
  useEffect(() => {
    if (!cloudConnected && !apiKey && !groqApiKey) return;
    const hoje = getLocalDateKey();
    if (autoLoadedDateRef.current !== hoje) {
      autoLoadedDateRef.current = hoje;
      generateDevotional(getTemaDoDia(), 'Hoje', false);
    }

    const agora = new Date();
    const proximaMeiaNoite = new Date(
      agora.getFullYear(),
      agora.getMonth(),
      agora.getDate() + 1,
      0,
      0,
      5
    );
    const msAteMeiaNoite = Math.max(proximaMeiaNoite.getTime() - agora.getTime(), 10000);
    const timer = setTimeout(() => {
      const novoDia = getLocalDateKey();
      autoLoadedDateRef.current = novoDia;
      generateDevotional(getTemaDoDia(), 'Hoje', false);
    }, msAteMeiaNoite);

    return () => clearTimeout(timer);
  }, [cloudConnected, apiKey, groqApiKey]);

  const copyText = (text, label = 'Copiado!') => {
    navigator.clipboard.writeText(text);
    setCopiedMsg(label);
    setTimeout(() => setCopiedMsg(''), 2500);
  };

  const shareWhatsApp = () => {
    const notesBlock = userNotes.trim() ? `\n\n*Minhas Anotações:*\n${userNotes.trim()}` : '';
    const msg = `*VERITAS — Na Verdade da Palavra*\n\n*${devotional.tema}*\n\n_${devotional.textoBiblico} (NTLH)_\n\n*Contexto:*\n${devotional.contexto}\n\n*Devocional:*\n${devotional.reflexao}\n\n*Oração:*\n_${devotional.oracao}_${notesBlock}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleGeneratePdf = () => {
    const escapeHtml = (str) =>
      String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const logoSrc = brasaoImg.startsWith('data:')
      ? brasaoImg
      : `${window.location.origin}${brasaoImg.startsWith('/') ? '' : '/'}${brasaoImg}`;

    const reflexaoHtml = escapeHtml(devotional.reflexao)
      .split('\n\n')
      .map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
      .join('');

    const notesHtml = userNotes.trim()
      ? `<div class="notes-box">
          <h3>Minhas Anotações e Esboço de Pregação</h3>
          ${escapeHtml(userNotes.trim())
            .split('\n')
            .map((line) => `<p>${line || '&nbsp;'}</p>`)
            .join('')}
        </div>`
      : '';

    const htmlContent = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(devotional.tema)} - Veritas</title>
  <style>
    @page { margin: 18mm; }
    body {
      font-family: Georgia, 'Times New Roman', serif;
      color: #221B14;
      line-height: 1.65;
      max-width: 720px;
      margin: 0 auto;
      padding: 16px;
    }
    .brand-bar {
      display: flex;
      align-items: center;
      gap: 14px;
      padding-bottom: 14px;
      margin-bottom: 16px;
      border-bottom: 2px solid #8C6D46;
    }
    .brand-logo {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid #8C6D46;
      background: #111;
      flex-shrink: 0;
    }
    .brand-name {
      font-size: 20px;
      font-weight: bold;
      letter-spacing: 2px;
      color: #5C4326;
      margin: 0;
    }
    .brand-motto {
      font-size: 11px;
      font-style: italic;
      color: #7A5832;
      margin: 2px 0 0;
    }
    .meta {
      font-size: 10.5px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      color: #7A5832;
      font-family: Arial, sans-serif;
      font-weight: bold;
      margin-bottom: 4px;
    }
    h1 {
      font-size: 24px;
      margin: 0 0 14px;
      color: #3D2B17;
    }
    blockquote {
      background: #F6EFE3;
      border-left: 4px solid #8C6D46;
      padding: 12px 16px;
      margin: 16px 0;
      font-style: italic;
      font-size: 15px;
    }
    h3 {
      font-family: Arial, sans-serif;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 1.2px;
      color: #7A5832;
      margin: 18px 0 6px;
    }
    p {
      font-size: 14.5px;
      text-align: justify;
      margin: 0 0 12px;
    }
    .prayer-box {
      background: #F9F5EE;
      border: 1px solid #DFD1BA;
      border-radius: 8px;
      padding: 12px 16px;
      margin-top: 18px;
    }
    .notes-box {
      margin-top: 22px;
      padding-top: 14px;
      border-top: 2px dashed #C8B496;
    }
    .notes-box p {
      text-align: left;
      margin-bottom: 6px;
    }
  </style>
</head>
<body>
  <div class="brand-bar">
    <img src="${logoSrc}" alt="Escudo Veritas" class="brand-logo" />
    <div>
      <p class="brand-name">VERITAS</p>
      <p class="brand-motto">“Conhecereis a verdade e a verdade vos libertará”</p>
    </div>
  </div>
  <div class="meta">${escapeHtml(selectedTheme)} • NTLH</div>
  <h1>${escapeHtml(devotional.tema)}</h1>
  <blockquote>${escapeHtml(devotional.textoBiblico)} <span style="font-style:normal;font-size:12px;">(NTLH)</span></blockquote>
  <h3>Contexto</h3>
  <p>${escapeHtml(devotional.contexto)}</p>
  <h3>Reflexão</h3>
  ${reflexaoHtml}
  <div class="prayer-box">
    <h3 style="margin-top:0;">Oração</h3>
    <p style="font-style:italic; margin-bottom:0;">${escapeHtml(devotional.oracao)}</p>
  </div>
  ${notesHtml}
</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 450);
    } else {
      window.print();
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!userProfile.nome || !userProfile.email) {
      alert('Preencha pelo menos seu Nome Completo e E-mail.');
      return;
    }

    const emailKey = userProfile.email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
    const payload = {
      ...userProfile,
      email: userProfile.email.trim(),
      createdAt: userProfile.createdAt || new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'veritas_users', emailKey), payload, { merge: true });
    } catch (err) {
      console.error('Erro ao salvar usuário na nuvem:', err);
    }

    setMembersList((prev) => {
      const exists = prev.find((m) => m.email === payload.email);
      if (exists) return prev.map((m) => (m.email === payload.email ? payload : m));
      return [...prev, payload];
    });
    alert('Cadastro salvo com sucesso!');
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const compressedUrl = await compressImage(file, 750, 0.72);
    const captionToUse = newPhotoCaption.trim() || 'Visita Missionária TOC TOC da Alegria';

    try {
      await addDoc(collection(db, 'veritas_photos'), {
        imageUrl: compressedUrl,
        caption: captionToUse,
        createdAt: new Date().toISOString()
      });
    } catch {
      setGallery((prev) => [
        { id: Date.now(), url: compressedUrl, caption: captionToUse },
        ...prev
      ]);
    }

    setNewPhotoCaption('');
    e.target.value = '';
  };

  const updatePhotoCaption = async (id, newText) => {
    setGallery((prev) =>
      prev.map((item) => (item.id === id ? { ...item, caption: newText } : item))
    );
    try {
      await setDoc(doc(db, 'veritas_photos', String(id)), { caption: newText }, { merge: true });
    } catch {
      // Fallback local
    }
  };

  const handleDeletePhoto = async (id) => {
    setGallery((prev) => prev.filter((item) => item.id !== id));
    try {
      await deleteDoc(doc(db, 'veritas_photos', String(id)));
    } catch {
      // Fallback local
    }
  };

  const activateMemberYear = async (member) => {
    const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0];
    const emailKey = (member.id || member.email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_'));

    try {
      await setDoc(
        doc(db, 'veritas_users', emailKey),
        { status: 'active', expiraEm: nextYear },
        { merge: true }
      );
    } catch (err) {
      console.error('Erro ao liberar usuário na nuvem:', err);
    }

    setMembersList((prev) =>
      prev.map((m) => (m.email === member.email ? { ...m, status: 'active', expiraEm: nextYear } : m))
    );
    if (userProfile.email === member.email) {
      setUserProfile((prev) => ({ ...prev, status: 'active', expiraEm: nextYear }));
    }
  };

  const isExpired =
    billingEnabled &&
    userProfile.status !== 'active' &&
    new Date() > new Date(userProfile.expiraEm);

  // Zoom real via style inline (funciona sempre no celular sem quebrar botões ou abas)
  const zoomScale = Number(zoomLevel) / 100 || 1;
  const readingStyles = {
    title: { fontSize: `${Math.round(24 * zoomScale)}px`, lineHeight: 1.25 },
    verse: { fontSize: `${Math.round(16.5 * zoomScale)}px`, lineHeight: 1.6 },
    body: { fontSize: `${Math.round(16 * zoomScale)}px`, lineHeight: 1.7 }
  };

  const currentBook = BIBLE_BOOKS[bibleBookIndex] || BIBLE_BOOKS[0];
  const isFirstChapter = bibleBookIndex === 0 && bibleChapter === 1;
  const isLastChapter =
    bibleBookIndex === BIBLE_BOOKS.length - 1 && bibleChapter === currentBook.chapters;

  // Dados exibidos na aba ativa da Bíblia (principal, versão de comparação ou expositor)
  const showingExpositorTab = isExpositorOpen && expositorActiveTab === 'expositor';
  const showingCompareTab = isComparing && !showingExpositorTab && compareActiveTab === 'secondary';
  const displayedVersion = showingCompareTab ? compareVersion : bibleVersion;
  const displayedVerses = showingCompareTab ? compareVerses : bibleVerses;
  const displayedLoading = showingExpositorTab
    ? bibleLoading || expositorLoading
    : showingCompareTab
      ? compareLoading
      : bibleLoading;
  const displayedError = showingExpositorTab
    ? bibleError || expositorError
    : showingCompareTab
      ? compareError
      : bibleError;
  const currentExpositorObj =
    EXPOSITOR_STYLES.find((s) => s.id === expositorStyleId) || EXPOSITOR_STYLES[0];

  const devHighlightPrefix = `dev_${normalizeSlug(devotional.tema)}`;

  const renderHighlighterBar = (targetKey, onClose) => (
    <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#EFE6D5] dark:bg-[#2B2520] border border-[#D4C3A8] dark:border-[#3E362E] shadow-sm font-sans-ui print:hidden">
      <Highlighter className="w-3.5 h-3.5 text-[#6E4E2E] dark:text-[#D4B483]" />
      {HIGHLIGHT_COLORS.map((c) => {
        const active = highlights[targetKey] === c.id;
        return (
          <button
            key={c.id}
            type="button"
            title={`Grifar em ${c.label}`}
            onClick={(e) => {
              e.stopPropagation();
              setHighlightColor(targetKey, c.id);
              if (onClose) onClose();
            }}
            className={`w-5 h-5 rounded-full border-2 transition ${c.dotClass} ${
              active ? 'ring-2 ring-[#5C4326] dark:ring-white scale-110' : 'hover:scale-110'
            }`}
          />
        );
      })}
      {highlights[targetKey] && (
        <button
          type="button"
          title="Remover marca-texto"
          onClick={(e) => {
            e.stopPropagation();
            setHighlightColor(targetKey, null);
            if (onClose) onClose();
          }}
          className="ml-0.5 p-0.5 rounded-full hover:bg-black/10 text-[#5C4326] dark:text-[#D4B483]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F5EFE2] dark:bg-[#161412] text-[#2C241B] dark:text-[#E8DFD1] font-sans-ui transition-colors duration-300 overflow-x-hidden">
      <header className="border-b border-[#D8CCB8] dark:border-[#2E2924] bg-[#EFE6D5]/90 dark:bg-[#1C1917]/90 backdrop-blur-sm sticky top-0 z-30 print:hidden">
        <div className="max-w-3xl mx-auto px-3 sm:px-4 py-3 flex items-center justify-between gap-2">
          <div onClick={handleLogoTap} className="flex items-center gap-3 cursor-pointer select-none min-w-0">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-[#8C6D46] shadow-md bg-[#111] flex items-center justify-center shrink-0">
              <img
                src={brasaoImg}
                alt="Escudo Veritas"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-3xl font-bold tracking-wider text-[#5C4326] dark:text-[#D4B483] truncate">
                VERITAS
              </h1>
              <p className="text-[11px] sm:text-xs italic font-serif-read text-[#6E5A44] dark:text-[#A89882] leading-snug">
                “Conhecereis a verdade e a verdade vos libertará”
              </p>
            </div>
          </div>

          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-2 rounded-full border border-[#D4C5AE] dark:border-[#38322C] hover:bg-[#E6DAC6] dark:hover:bg-[#292420] shrink-0"
          >
            {darkMode ? <Sun className="w-5 h-5 text-[#D4B483]" /> : <Moon className="w-5 h-5 text-[#5C4326]" />}
          </button>
        </div>

        {/* Barra superior: Devocional / Bíblia / Projeto / Ajustes */}
        <nav className="max-w-3xl mx-auto px-2 sm:px-4 flex gap-1 border-t border-[#E2D6C3] dark:border-[#26221E]">
          <button
            onClick={() => setActiveTab('devocional')}
            className={`flex-1 py-2.5 px-1 text-[11px] sm:text-sm font-semibold flex items-center justify-center gap-1 border-b-2 transition whitespace-nowrap ${
              activeTab === 'devocional'
                ? 'border-[#7A5832] text-[#5C4326] dark:border-[#D4B483] dark:text-[#D4B483]'
                : 'border-transparent opacity-70 hover:opacity-100'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> Devocional
          </button>
          <button
            onClick={() => setActiveTab('biblia')}
            className={`flex-1 py-2.5 px-1 text-[11px] sm:text-sm font-semibold flex items-center justify-center gap-1 border-b-2 transition whitespace-nowrap ${
              activeTab === 'biblia'
                ? 'border-[#7A5832] text-[#5C4326] dark:border-[#D4B483] dark:text-[#D4B483]'
                : 'border-transparent opacity-70 hover:opacity-100'
            }`}
          >
            <Book className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> Bíblia
          </button>
          <button
            onClick={() => setActiveTab('projeto')}
            className={`flex-1 py-2.5 px-1 text-[11px] sm:text-sm font-semibold flex items-center justify-center gap-1 border-b-2 transition whitespace-nowrap ${
              activeTab === 'projeto'
                ? 'border-[#7A5832] text-[#5C4326] dark:border-[#D4B483] dark:text-[#D4B483]'
                : 'border-transparent opacity-70 hover:opacity-100'
            }`}
          >
            <HeartHandshake className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> Projeto
          </button>
          <button
            onClick={() => setActiveTab('config')}
            className={`flex-1 py-2.5 px-1 text-[11px] sm:text-sm font-semibold flex items-center justify-center gap-1 border-b-2 transition whitespace-nowrap ${
              activeTab === 'config'
                ? 'border-[#7A5832] text-[#5C4326] dark:border-[#D4B483] dark:text-[#D4B483]'
                : 'border-transparent opacity-70 hover:opacity-100'
            }`}
          >
            <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> Ajustes
          </button>
        </nav>
      </header>

      {showMasterAuth && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <form onSubmit={verifyMasterPin} className="bg-[#FAF6EE] dark:bg-[#221E1B] p-6 rounded-xl max-w-xs w-full border border-[#C9B99F] shadow-xl">
            <div className="flex items-center gap-2 mb-3 text-[#5C4326] dark:text-[#D4B483] font-bold">
              <Lock className="w-5 h-5" /> Acesso Mestre
            </div>
            <input
              type="password"
              placeholder="Digite a senha mestre"
              value={masterPassInput}
              onChange={(e) => setMasterPassInput(e.target.value)}
              className="w-full px-3 py-2 rounded border border-[#C9B99F] bg-white dark:bg-[#161412] mb-4"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowMasterAuth(false)} className="px-3 py-1.5 text-sm opacity-75">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 text-sm bg-[#6E4E2E] text-white rounded font-semibold">
                Entrar
              </button>
            </div>
          </form>
        </div>
      )}

      <main className="max-w-3xl w-full mx-auto px-3 sm:px-4 pt-5 pb-12 flex-1">
        {isExpired && activeTab === 'devocional' && (
          <div className="bg-[#FAF5EA] dark:bg-[#211D1A] border border-[#D4C3A8] dark:border-[#3A332C] rounded-2xl p-6 text-center shadow-md">
            <ShieldCheck className="w-12 h-12 mx-auto text-[#7A5832] dark:text-[#D4B483] mb-3" />
            <h2 className="font-display text-xl font-bold mb-2">Seu período de teste de 3 dias encerrou</h2>
            <p className="text-sm opacity-85 mb-4 max-w-md mx-auto">
              Para continuar gerando seus devocionais diários, manter o aplicativo no ar e apoiar projetos missionários, ative sua assinatura anual de <strong>R$ {annualPrice}</strong>.
            </p>
            <div className="bg-[#EFE6D5] dark:bg-[#161412] p-4 rounded-xl max-w-sm mx-auto mb-4 border border-[#D8CCB8] dark:border-[#2E2924]">
              <p className="text-xs uppercase tracking-wider opacity-70 mb-1">Chave Pix (E-mail)</p>
              <p className="font-mono font-bold text-sm select-all mb-3 break-all">toctocdaalegria@gmail.com</p>
              <button
                onClick={() => copyText('toctocdaalegria@gmail.com', 'Chave Pix copiada!')}
                className="w-full py-2 bg-[#6E4E2E] text-white rounded-lg text-sm font-semibold flex items-center justify-center gap-2"
              >
                <Copy className="w-4 h-4" /> {copiedMsg || 'Copiar Chave Pix'}
              </button>
            </div>
            <a
              href={`https://wa.me/5511992927033?text=${encodeURIComponent(`Olá Eduardo! Fiz o Pix de R$ ${annualPrice} para ativar meu acesso anual no Veritas. Meu e-mail cadastrado é: ${userProfile.email}`)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-700 text-white rounded-lg text-sm font-semibold"
            >
              <MessageCircle className="w-4 h-4" /> Enviar Comprovante no WhatsApp
            </a>
          </div>
        )}

        {activeTab === 'devocional' && !isExpired && (
          <div className="space-y-5">
            <section className="bg-[#EFE6D5]/70 dark:bg-[#1F1B18] border border-[#D8CCB8] dark:border-[#2E2924] rounded-2xl p-3.5 sm:p-5 print:hidden space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  onClick={() => generateDevotional(getTemaDoDia(), 'Hoje', false)}
                  className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-sm transition border bg-[#6E4E2E] text-white border-[#6E4E2E] hover:bg-[#593E24]"
                >
                  <Sparkles className="w-4 h-4 shrink-0" /> Palavra do Dia
                </button>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider opacity-70 mb-2">
                  Temas Rápidos
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {TEMAS_RAPIDOS.map((tema) => (
                    <button
                      key={tema}
                      onClick={() => generateDevotional(tema, 'Hoje', false)}
                      className="py-2 px-1.5 text-xs sm:text-sm font-medium rounded-lg border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#26211D] hover:border-[#7A5832] transition text-center truncate"
                    >
                      {tema}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider opacity-70 mb-2">
                  Tema Exclusivo (1 geração livre por dia)
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customThemeInput}
                    onChange={(e) => setCustomThemeInput(e.target.value)}
                    placeholder="Ex: Paciência no lar, Salmo 23..."
                    className="flex-1 min-w-0 px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                  />
                  <button
                    onClick={() => {
                      if (customThemeInput.trim()) setPendingCustomTheme(customThemeInput.trim());
                    }}
                    className="px-4 py-2 bg-[#5C4326] text-white rounded-xl text-xs sm:text-sm font-semibold shrink-0"
                  >
                    Estudar
                  </button>
                </div>

                {pendingCustomTheme && (
                  <div className="mt-3 p-3 rounded-xl bg-[#FAF6EE] dark:bg-[#26211D] border border-[#C8B496] space-y-2">
                    <p className="text-xs font-semibold">
                      Estudar “{pendingCustomTheme}” por quanto tempo?
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {['Apenas Hoje', 'Semana (7 dias)', 'Mês (30 dias)'].map((opt) => (
                        <button
                          key={opt}
                          onClick={() => generateDevotional(pendingCustomTheme, opt, true)}
                          className="px-2 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg bg-[#6E4E2E] text-white hover:bg-[#573D23] text-center"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>

            <article className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 sm:p-10 shadow-md font-serif-read">
              {loading ? (
                <div className="py-16 text-center space-y-3 font-sans-ui">
                  <Hourglass className="w-10 h-10 mx-auto animate-spin text-[#7A5832] dark:text-[#D4B483]" />
                  <p className="text-2xl font-bold tabular-nums text-[#5C4326] dark:text-[#D4B483]">
                    {loadingSeconds}s
                  </p>
                  <p className="text-sm italic opacity-80 font-serif-read">
                    Preparando seu devocional na Palavra (NTLH)...
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {devotionalNotice && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-sans-ui text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
                      <span>{devotionalNotice}</span>
                      <button
                        type="button"
                        onClick={() => generateDevotional(selectedTheme.split(' (')[0], 'Hoje', false)}
                        className="px-2.5 py-1 bg-[#6E4E2E] text-white rounded-lg font-semibold shrink-0"
                      >
                        Tentar
                      </button>
                    </div>
                  )}

                  <div className="border-b border-[#E5D9C3] dark:border-[#2F2923] pb-4 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] sm:text-xs font-sans-ui uppercase tracking-widest text-[#8C6D46] dark:text-[#C5A472] block">
                        {selectedTheme} • Leitura, oração e reflexão ~10 min
                      </span>
                      <h2
                        style={readingStyles.title}
                        className="font-display font-bold text-[#3D2B17] dark:text-[#E6D3B3] mt-1 break-words"
                      >
                        {devotional.tema}
                      </h2>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-sans-ui opacity-65 print:hidden">
                      <Highlighter className="w-3.5 h-3.5" /> Toque no texto para grifar
                    </span>
                  </div>

                  {/* Versículo bíblico com marca-texto */}
                  <div>
                    <blockquote
                      style={readingStyles.verse}
                      onClick={() =>
                        setActiveDevHighlightTarget(
                          activeDevHighlightTarget === `${devHighlightPrefix}_verse`
                            ? null
                            : `${devHighlightPrefix}_verse`
                        )
                      }
                      className={`p-4 rounded-xl bg-[#F4ECE0] dark:bg-[#26211D] border-l-4 border-[#8C6D46] italic break-words cursor-pointer transition ${getHighlightClass(
                        highlights[`${devHighlightPrefix}_verse`]
                      )}`}
                    >
                      {devotional.textoBiblico}{' '}
                      <span className="not-italic font-sans-ui text-xs font-bold text-[#8C6D46] dark:text-[#D4B483]">
                        (NTLH)
                      </span>
                    </blockquote>
                    {activeDevHighlightTarget === `${devHighlightPrefix}_verse` &&
                      renderHighlighterBar(`${devHighlightPrefix}_verse`, () =>
                        setActiveDevHighlightTarget(null)
                      )}
                  </div>

                  <div>
                    <h3 className="font-sans-ui text-xs font-bold uppercase tracking-wider text-[#8C6D46] dark:text-[#C5A472] mb-1.5">
                      Contexto
                    </h3>
                    <p
                      style={readingStyles.body}
                      onClick={() =>
                        setActiveDevHighlightTarget(
                          activeDevHighlightTarget === `${devHighlightPrefix}_ctx`
                            ? null
                            : `${devHighlightPrefix}_ctx`
                        )
                      }
                      className={`text-left sm:text-justify break-words cursor-pointer transition ${getHighlightClass(
                        highlights[`${devHighlightPrefix}_ctx`]
                      )}`}
                    >
                      {devotional.contexto}
                    </p>
                    {activeDevHighlightTarget === `${devHighlightPrefix}_ctx` &&
                      renderHighlighterBar(`${devHighlightPrefix}_ctx`, () =>
                        setActiveDevHighlightTarget(null)
                      )}
                  </div>

                  <div
                    style={readingStyles.body}
                    className="space-y-4 text-left sm:text-justify break-words"
                  >
                    {devotional.reflexao.split('\n\n').map((paragrafo, idx) => {
                      const pKey = `${devHighlightPrefix}_p${idx}`;
                      return (
                        <div key={idx}>
                          <p
                            onClick={() =>
                              setActiveDevHighlightTarget(
                                activeDevHighlightTarget === pKey ? null : pKey
                              )
                            }
                            className={`cursor-pointer transition ${getHighlightClass(
                              highlights[pKey]
                            )}`}
                          >
                            {paragrafo}
                          </p>
                          {activeDevHighlightTarget === pKey &&
                            renderHighlighterBar(pKey, () =>
                              setActiveDevHighlightTarget(null)
                            )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-4 rounded-xl bg-[#F4ECE0]/70 dark:bg-[#26211D]/70 border border-[#E2D4BC] dark:border-[#332C26]">
                    <h3 className="font-sans-ui text-xs font-bold uppercase tracking-wider text-[#8C6D46] dark:text-[#C5A472] mb-1">
                      Oração
                    </h3>
                    <p
                      style={readingStyles.body}
                      className="italic break-words"
                    >
                      {devotional.oracao}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#E5D9C3] dark:border-[#2F2923] font-sans-ui">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#8C6D46] dark:text-[#C5A472] mb-2">
                      Minhas Anotações e Experiências com Deus
                    </label>
                    <textarea
                      rows={4}
                      value={userNotes}
                      onChange={(e) => setUserNotes(e.target.value)}
                      placeholder="Escreva aqui o que Deus falou ao seu coração hoje ou seus pedidos de oração (sairá junto ao gerar o PDF)..."
                      className="w-full p-3 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#38312A] bg-[#FAF6EE] dark:bg-[#161412] focus:outline-none print:hidden"
                    />
                    {userNotes.trim() && (
                      <div className="hidden print:block whitespace-pre-line text-sm leading-relaxed">
                        {userNotes}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2 pt-2 font-sans-ui print:hidden">
                    <button
                      onClick={shareWhatsApp}
                      className="w-full sm:w-auto px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      <Share2 className="w-4 h-4 shrink-0" /> Compartilhar no WhatsApp
                    </button>
                    <button
                      onClick={() =>
                        copyText(
                          `${devotional.tema}\n\n${devotional.textoBiblico} (NTLH)\n\nContexto:\n${devotional.contexto}\n\n${devotional.reflexao}\n\nOração:\n${devotional.oracao}${userNotes.trim() ? `\n\nMinhas Anotações:\n${userNotes.trim()}` : ''}`,
                          'Devocional copiado!'
                        )
                      }
                      className="w-full sm:w-auto px-4 py-2.5 border border-[#C9B99F] dark:border-[#3A332C] rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      <Copy className="w-4 h-4 shrink-0" /> {copiedMsg || 'Copiar Texto'}
                    </button>
                    <button
                      onClick={handleGeneratePdf}
                      className="w-full sm:w-auto px-4 py-2.5 bg-[#6E4E2E] hover:bg-[#593E24] text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      <FileText className="w-4 h-4 shrink-0" /> Gerar PDF
                    </button>
                  </div>
                </div>
              )}
            </article>
          </div>
        )}

        {/* ABA BÍBLIA INDEPENDENTE COM MARCA-TEXTO, COMPARAÇÃO E MODO EXPOSITOR */}
        {activeTab === 'biblia' && (
          <div className="space-y-5">
            <section className="bg-[#EFE6D5]/70 dark:bg-[#1F1B18] border border-[#D8CCB8] dark:border-[#2E2924] rounded-2xl p-3.5 sm:p-5 print:hidden space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
                <div className="flex-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider opacity-70 mb-1">
                    Versão da Bíblia
                  </label>
                  <select
                    value={bibleVersion}
                    onChange={(e) => setBibleVersion(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-semibold rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                  >
                    {BIBLE_READER_VERSIONS.map((v) => (
                      <option key={v.code} value={v.code}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (isComparing) {
                        setIsComparing(false);
                        setCompareActiveTab('primary');
                        setShowComparePicker(false);
                      } else {
                        setShowComparePicker(!showComparePicker);
                        setShowExpositorPicker(false);
                      }
                    }}
                    className={`flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 border transition shrink-0 ${
                      isComparing
                        ? 'bg-[#6E4E2E] text-white border-[#6E4E2E]'
                        : 'bg-[#FAF6EE] dark:bg-[#26211D] text-[#5C4326] dark:text-[#D4B483] border-[#D4C3A8] dark:border-[#362F29] hover:border-[#7A5832]'
                    }`}
                  >
                    {isComparing ? <X className="w-4 h-4" /> : <Columns2 className="w-4 h-4" />}
                    {isComparing ? 'Fechar' : 'Comparar'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (isExpositorOpen) {
                        setIsExpositorOpen(false);
                        setExpositorActiveTab('bible');
                        setShowExpositorPicker(false);
                      } else {
                        setShowExpositorPicker(!showExpositorPicker);
                        setShowComparePicker(false);
                      }
                    }}
                    className={`flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 border transition shrink-0 ${
                      isExpositorOpen
                        ? 'bg-[#6E4E2E] text-white border-[#6E4E2E]'
                        : 'bg-[#FAF6EE] dark:bg-[#26211D] text-[#5C4326] dark:text-[#D4B483] border-[#D4C3A8] dark:border-[#362F29] hover:border-[#7A5832]'
                    }`}
                  >
                    {isExpositorOpen ? <X className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
                    {isExpositorOpen ? 'Fechar' : 'Expositor'}
                  </button>
                </div>
              </div>

              {showComparePicker && !isComparing && (
                <div className="p-3 rounded-xl bg-[#FAF6EE] dark:bg-[#26211D] border border-[#C8B496] space-y-2">
                  <p className="text-xs font-semibold">Escolha a segunda versão para comparar:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {BIBLE_READER_VERSIONS.filter((v) => v.code !== bibleVersion).map((v) => (
                      <button
                        key={v.code}
                        type="button"
                        onClick={() => {
                          setCompareVersion(v.code);
                          setIsComparing(true);
                          setCompareActiveTab('secondary');
                          setExpositorActiveTab('bible');
                          setShowComparePicker(false);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#6E4E2E] hover:bg-[#573D23] text-white text-xs font-semibold"
                      >
                        {v.code}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {showExpositorPicker && !isExpositorOpen && (
                <div className="p-3 rounded-xl bg-[#FAF6EE] dark:bg-[#26211D] border border-[#C8B496] space-y-2">
                  <p className="text-xs font-semibold">Escolha o estilo de Expositor Protestante:</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {EXPOSITOR_STYLES.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => {
                          setExpositorStyleId(style.id);
                          setIsExpositorOpen(true);
                          setExpositorActiveTab('expositor');
                          setShowExpositorPicker(false);
                        }}
                        className="p-2.5 rounded-lg bg-[#6E4E2E] hover:bg-[#573D23] text-white text-left transition"
                      >
                        <span className="block text-xs font-bold">{style.label}</span>
                        <span className="block text-[11px] opacity-85 mt-0.5">{style.subtitle}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider opacity-70 mb-1">
                    Livro
                  </label>
                  <select
                    value={bibleBookIndex}
                    onChange={(e) => {
                      setBibleBookIndex(Number(e.target.value));
                      setBibleChapter(1);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                  >
                    <optgroup label="Antigo Testamento">
                      {BIBLE_BOOKS.map((b, idx) =>
                        b.test === 'AT' ? (
                          <option key={b.id} value={idx}>
                            {b.name}
                          </option>
                        ) : null
                      )}
                    </optgroup>
                    <optgroup label="Novo Testamento">
                      {BIBLE_BOOKS.map((b, idx) =>
                        b.test === 'NT' ? (
                          <option key={b.id} value={idx}>
                            {b.name}
                          </option>
                        ) : null
                      )}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider opacity-70 mb-1">
                    Capítulo
                  </label>
                  <select
                    value={bibleChapter}
                    onChange={(e) => setBibleChapter(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                  >
                    {Array.from({ length: currentBook.chapters }, (_, i) => i + 1).map((num) => (
                      <option key={num} value={num}>
                        Capítulo {num}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider opacity-70 mb-1">
                    Ir para Versículo
                  </label>
                  <select
                    value={selectedVerse || ''}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val) scrollToVerse(val);
                    }}
                    disabled={displayedVerses.length === 0}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412] disabled:opacity-50"
                  >
                    <option value="">Todos ({displayedVerses.length})</option>
                    {displayedVerses.map((v) => (
                      <option key={v.verse} value={v.verse}>
                        Versículo {v.verse}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            <article
              ref={bibleTopRef}
              className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 sm:p-10 shadow-md font-serif-read"
            >
              {/* Abas de troca rápida: Principal / Comparar / Expositor */}
              {(isComparing || isExpositorOpen) && (
                <div className="mb-5 flex flex-wrap gap-2 border-b border-[#E5D9C3] dark:border-[#2F2923] pb-3 font-sans-ui print:hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setCompareActiveTab('primary');
                      setExpositorActiveTab('bible');
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold border transition ${
                      !showingCompareTab && !showingExpositorTab
                        ? 'bg-[#6E4E2E] text-white border-[#6E4E2E] shadow-sm'
                        : 'bg-[#FAF6EE] dark:bg-[#26211D] text-[#5C4326] dark:text-[#D4B483] border-[#D4C3A8] dark:border-[#362F29]'
                    }`}
                  >
                    {bibleVersion}
                  </button>
                  {isComparing && (
                    <button
                      type="button"
                      onClick={() => {
                        setCompareActiveTab('secondary');
                        setExpositorActiveTab('bible');
                      }}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold border transition ${
                        showingCompareTab
                          ? 'bg-[#6E4E2E] text-white border-[#6E4E2E] shadow-sm'
                          : 'bg-[#FAF6EE] dark:bg-[#26211D] text-[#5C4326] dark:text-[#D4B483] border-[#D4C3A8] dark:border-[#362F29]'
                      }`}
                    >
                      {compareVersion}
                    </button>
                  )}
                  {isExpositorOpen && (
                    <button
                      type="button"
                      onClick={() => setExpositorActiveTab('expositor')}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold border transition ${
                        showingExpositorTab
                          ? 'bg-[#6E4E2E] text-white border-[#6E4E2E] shadow-sm'
                          : 'bg-[#FAF6EE] dark:bg-[#26211D] text-[#5C4326] dark:text-[#D4B483] border-[#D4C3A8] dark:border-[#362F29]'
                      }`}
                    >
                      Expositor ({expositorStyleId === 'devocional' ? 'Prático' : 'Teológico'})
                    </button>
                  )}
                </div>
              )}

              {/* Seletor rápido para alternar entre os 2 expositores dentro da aba Expositor */}
              {showingExpositorTab && (
                <div className="mb-4 flex gap-2 font-sans-ui print:hidden">
                  {EXPOSITOR_STYLES.map((style) => (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => setExpositorStyleId(style.id)}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] sm:text-xs font-semibold border transition ${
                        expositorStyleId === style.id
                          ? 'bg-[#EFE2C6] dark:bg-[#32291F] text-[#5C4326] dark:text-[#E6D3B3] border-[#8C6D46]'
                          : 'bg-transparent border-[#D4C3A8] dark:border-[#362F29] opacity-75 hover:opacity-100'
                      }`}
                    >
                      {style.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="border-b border-[#E5D9C3] dark:border-[#2F2923] pb-4 mb-5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] sm:text-xs font-sans-ui uppercase tracking-widest text-[#8C6D46] dark:text-[#C5A472] block">
                    {showingExpositorTab
                      ? `Modo Expositor • ${currentExpositorObj.label}`
                      : `Bíblia Sagrada • ${displayedVersion}`}
                  </span>
                  <h2
                    style={readingStyles.title}
                    className="font-display font-bold text-[#3D2B17] dark:text-[#E6D3B3] mt-0.5"
                  >
                    {currentBook.name} {bibleChapter}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  {!showingExpositorTab && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-sans-ui opacity-65 print:hidden">
                      <Highlighter className="w-3.5 h-3.5" /> Toque no versículo para grifar
                    </span>
                  )}
                  <button
                    onClick={() => {
                      const textoCompleto = displayedVerses
                        .map((v) => {
                          const expNote = showingExpositorTab ? expositorNotes[String(v.verse)] : '';
                          return `${v.verse}. ${v.text}${expNote ? `\n   [Exposição]: ${expNote}` : ''}`;
                        })
                        .join('\n\n');
                      copyText(
                        `${currentBook.name} ${bibleChapter} (${showingExpositorTab ? currentExpositorObj.label : displayedVersion})\n\n${textoCompleto}`,
                        'Capítulo copiado!'
                      );
                    }}
                    disabled={displayedVerses.length === 0}
                    className="px-3 py-1.5 border border-[#C9B99F] dark:border-[#3A332C] rounded-lg text-xs font-sans-ui font-semibold flex items-center gap-1.5 disabled:opacity-40"
                  >
                    <Copy className="w-3.5 h-3.5" /> {copiedMsg || 'Copiar'}
                  </button>
                </div>
              </div>

              {displayedLoading ? (
                <div className="py-16 text-center space-y-3">
                  <Hourglass className="w-8 h-8 mx-auto animate-spin text-[#7A5832]" />
                  <p className="text-sm italic opacity-80">
                    {showingExpositorTab
                      ? `Preparando comentários de ${currentExpositorObj.label} para ${currentBook.name} ${bibleChapter}...`
                      : `Carregando ${currentBook.name} ${bibleChapter} (${displayedVersion})...`}
                  </p>
                </div>
              ) : displayedError ? (
                <div className="py-10 text-center space-y-3 font-sans-ui">
                  <p className="text-sm text-amber-700 dark:text-amber-400">{displayedError}</p>
                  <button
                    onClick={() =>
                      showingExpositorTab
                        ? loadExpositorNotes(bibleBookIndex, bibleChapter, expositorStyleId, bibleVerses)
                        : showingCompareTab
                          ? loadCompareChapter(bibleBookIndex, bibleChapter, compareVersion)
                          : loadBibleChapter(bibleBookIndex, bibleChapter, bibleVersion)
                    }
                    className="px-4 py-2 bg-[#6E4E2E] text-white rounded-xl text-xs font-semibold"
                  >
                    Tentar Novamente
                  </button>
                </div>
              ) : (
                <div style={readingStyles.body} className="space-y-3 text-left sm:text-justify">
                  {displayedVerses.map((v) => {
                    const vKey = `bible_${currentBook.id}_${bibleChapter}_${v.verse}`;
                    const hlClass = getHighlightClass(highlights[vKey]);
                    const isSelected = selectedVerse === v.verse;
                    const expNote = showingExpositorTab ? expositorNotes[String(v.verse)] : null;
                    return (
                      <div key={v.verse} id={`bible-verse-${v.verse}`}>
                        <p
                          onClick={() => setSelectedVerse(isSelected ? null : v.verse)}
                          className={`rounded-lg px-2 py-1 -mx-2 transition cursor-pointer ${
                            hlClass
                              ? hlClass
                              : isSelected
                                ? 'bg-[#EFE2C6] dark:bg-[#32291F]'
                                : 'hover:bg-[#F4ECE0]/60 dark:hover:bg-[#26211D]/60'
                          }`}
                        >
                          <sup className="font-sans-ui font-bold text-[#8C6D46] dark:text-[#D4B483] mr-1.5 text-xs">
                            {v.verse}
                          </sup>
                          {v.text}
                        </p>
                        {expNote && (
                          <div className="mt-1 mb-3 pl-3 py-1.5 border-l-2 border-[#8C6D46]/70 bg-[#F4ECE0]/60 dark:bg-[#26211D]/60 rounded-r-lg text-[13.5px] sm:text-[14.5px] italic text-[#5C4326] dark:text-[#D4B483] leading-relaxed">
                            {expNote}
                          </div>
                        )}
                        {isSelected &&
                          renderHighlighterBar(vKey, () => setSelectedVerse(null))}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* SETAS DE NAVEGAÇÃO: PÁGINA ANTERIOR / PRÓXIMA PÁGINA */}
              <div className="mt-8 pt-5 border-t border-[#E5D9C3] dark:border-[#2F2923] flex items-center justify-between gap-3 font-sans-ui">
                <button
                  onClick={goPrevChapter}
                  disabled={isFirstChapter}
                  className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl border border-[#C9B99F] dark:border-[#3A332C] bg-[#FAF6EE] dark:bg-[#26211D] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 hover:border-[#7A5832] transition"
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" /> Anterior
                </button>

                <span className="text-[11px] sm:text-xs font-semibold opacity-70 text-center">
                  {currentBook.name} {bibleChapter}/{currentBook.chapters}
                </span>

                <button
                  onClick={goNextChapter}
                  disabled={isLastChapter}
                  className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-[#6E4E2E] hover:bg-[#593E24] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 transition"
                >
                  Próxima <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </article>
          </div>
        )}

        {activeTab === 'projeto' && (
          <div className="space-y-6">
            <div className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 sm:p-6 text-center shadow-sm">
              <img
                src={toctocLogoImg}
                alt={projectTitle}
                className="w-36 h-36 sm:w-40 sm:h-40 mx-auto object-contain mb-3 rounded-xl"
              />
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#5C4326] dark:text-[#D4B483]">
                {projectTitle}
              </h2>
              <p className="text-xs font-medium opacity-75 mt-1">
                {projectSubtitle}
              </p>

              <div
                style={readingStyles.body}
                className="mt-4 font-serif-read text-left sm:text-justify space-y-3"
              >
                {projectSummary.split('\n\n').map((paragrafo, idx) => (
                  <p key={idx}>{paragrafo}</p>
                ))}
              </div>

              <div className="mt-5 flex flex-col sm:flex-row justify-center gap-2.5">
                <a
                  href="https://instagram.com/toctocdaalegria"
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-pink-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm"
                >
                  Instagram @toctocdaalegria <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  onClick={() => setShowFullProject(!showFullProject)}
                  className="px-4 py-2.5 rounded-xl border border-[#C9B99F] dark:border-[#3A332C] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  {showFullProject ? 'Ocultar Projeto na Íntegra' : 'Ler Projeto Completo na Íntegra'}
                  {showFullProject ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              {showFullProject && (
                <div className="mt-5 p-4 rounded-xl bg-[#F4ECE0] dark:bg-[#161412] border border-[#D8C8AE] dark:border-[#2E2924] text-left text-xs sm:text-sm font-serif-read whitespace-pre-line leading-relaxed">
                  {projectFullText}
                </div>
              )}
            </div>

            <section className="space-y-3">
              <h3 className="font-display text-lg font-bold text-center text-[#5C4326] dark:text-[#D4B483]">
                Como Você Pode Contribuir com Esta Missão
              </h3>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="w-10 h-10 rounded-full bg-[#EFE6D5] dark:bg-[#2B2520] flex items-center justify-center text-[#7A5832] dark:text-[#D4B483] mb-3">
                      <Heart className="w-5 h-5" />
                    </div>
                    <h4 className="font-bold text-base mb-1">1. Orando</h4>
                    <p className="text-xs opacity-85 leading-relaxed">
                      Interceda pelas visitas nos hospitais, creches e lares, pela saúde dos voluntários e para que cada sorriso abra portas para o Evangelho de Cristo.
                    </p>
                  </div>
                  <p className="text-[11px] italic text-[#8C6D46] mt-3">“A oração de um justo é poderosa e eficaz.” Tg 5:16</p>
                </div>

                <div className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="w-10 h-10 rounded-full bg-[#EFE6D5] dark:bg-[#2B2520] flex items-center justify-center text-[#7A5832] dark:text-[#D4B483] mb-3">
                      <Users className="w-5 h-5" />
                    </div>
                    <h4 className="font-bold text-base mb-1">2. Se Voluntariando</h4>
                    <p className="text-xs opacity-85 leading-relaxed">
                      Sente o chamado missionário no coração? Venha caminhar conosco nas visitações e treinamentos (caracterizado ou não). Fale diretamente comigo:
                    </p>
                  </div>
                  <a
                    href={`https://wa.me/5511992927033?text=${encodeURIComponent('Olá Eduardo! Quero saber como posso ser voluntário no Projeto TOC TOC da Alegria.')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 w-full py-2 px-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" /> (11) 99292-7033 • Eduardo
                  </a>
                </div>

                <div className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="w-10 h-10 rounded-full bg-[#EFE6D5] dark:bg-[#2B2520] flex items-center justify-center text-[#7A5832] dark:text-[#D4B483] mb-3">
                      <Wallet className="w-5 h-5" />
                    </div>
                    <h4 className="font-bold text-base mb-1">3. Contribuindo Financeiramente</h4>
                    <p className="text-xs opacity-85 leading-relaxed">
                      Adquira sua licença anual do aplicativo ou oferte <strong>qualquer valor</strong> via Pix para custear materiais, livros e ações nas visitas:
                    </p>
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="p-2 rounded-lg bg-[#EFE6D5] dark:bg-[#161412] text-center font-mono text-[11px] font-bold select-all break-all">
                      toctocdaalegria@gmail.com
                    </div>
                    <button
                      onClick={() => copyText('toctocdaalegria@gmail.com', 'Pix copiado!')}
                      className="w-full py-2 px-3 bg-[#6E4E2E] hover:bg-[#593E24] text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" /> {copiedMsg || 'Copiar Chave Pix'}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 sm:p-6">
              <h3 className="font-display text-lg font-bold text-[#5C4326] dark:text-[#D4B483] mb-3">
                Mural de Visitas e Alegria
              </h3>
              {gallery.length === 0 ? (
                <p className="text-xs opacity-70 italic text-center py-6">
                  Em breve novas fotos das visitas em hospitais e creches serão publicadas aqui.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {gallery.map((item) => (
                    <div key={item.id} className="rounded-xl overflow-hidden border border-[#D8C8AE] dark:border-[#2E2924] bg-[#F4ECE0] dark:bg-[#161412]">
                      <img src={item.url} alt={item.caption} className="w-full h-56 object-cover" />
                      <p className="p-3 text-xs sm:text-sm font-medium">{item.caption}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'config' && (
          <div className="space-y-5">
            <form onSubmit={handleSaveProfile} className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
              <h2 className="font-display text-xl font-bold text-[#5C4326] dark:text-[#D4B483]">
                Meu Perfil e Preferências
              </h2>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Nome Completo</label>
                  <input
                    type="text"
                    value={userProfile.nome}
                    onChange={(e) => setUserProfile({ ...userProfile, nome: e.target.value })}
                    placeholder="Seu nome completo"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Data de Nascimento</label>
                  <input
                    type="date"
                    value={userProfile.nascimento}
                    onChange={(e) => setUserProfile({ ...userProfile, nascimento: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Igreja a qual é membro</label>
                  <input
                    type="text"
                    value={userProfile.igreja}
                    onChange={(e) => setUserProfile({ ...userProfile, igreja: e.target.value })}
                    placeholder="Nome da sua igreja"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">E-mail (Identificador da Assinatura)</label>
                  <input
                    type="email"
                    value={userProfile.email}
                    onChange={(e) => setUserProfile({ ...userProfile, email: e.target.value })}
                    placeholder="seuemail@exemplo.com"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Linguagem por Faixa Etária (Padrão)</label>
                <select
                  value={userProfile.faixaEtaria}
                  onChange={(e) => setUserProfile({ ...userProfile, faixaEtaria: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                >
                  <option value="Criança (até 10 anos)">Criança (até 10 anos)</option>
                  <option value="Adolescente (11 a 17 anos)">Adolescente (11 a 17 anos)</option>
                  <option value="Adulto (18+ anos)">Adulto (18+ anos)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Tamanho da Letra na Leitura</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: '100', label: 'Normal (100%)' },
                    { value: '120', label: 'Ampliado (120%)' },
                    { value: '140', label: 'Grande (140%)' }
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setZoomLevel(opt.value)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition text-center ${
                        zoomLevel === opt.value
                          ? 'bg-[#6E4E2E] text-white border-[#6E4E2E] shadow-sm'
                          : 'bg-[#FAF6EE] dark:bg-[#161412] border-[#D4C3A8] dark:border-[#362F29] text-[#5C4326] dark:text-[#D4B483]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs opacity-75">
                  Status: <strong>{userProfile.status === 'active' ? 'Anuidade Ativa' : 'Período Aberto / Teste'}</strong> (até {userProfile.expiraEm})
                </span>
                <button type="submit" className="px-5 py-2.5 bg-[#6E4E2E] text-white rounded-xl text-sm font-semibold">
                  Salvar Cadastro
                </button>
              </div>
            </form>

            {/* INSTALADOR NATIVO DENTRO DE AJUSTES */}
            <div className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 sm:p-6 space-y-3 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#5C4326] dark:text-[#D4B483]">
                Aplicativo no Celular
              </h3>
              {isStandalone ? (
                <div className="flex items-center gap-2 text-xs sm:text-sm text-emerald-700 dark:text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>O Veritas já está instalado como aplicativo neste aparelho.</span>
                </div>
              ) : (
                <>
                  <p className="text-xs sm:text-sm opacity-85">
                    Instale o Veritas diretamente no seu celular para abrir em tela cheia sem barra de navegador.
                  </p>
                  <a
                    href="/veritas.apk"
                    download="veritas.apk"
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition bg-[#6E4E2E] hover:bg-[#593E24] text-white"
                  >
                    <Download className="w-4 h-4" />
                    Baixar Aplicativo (Android APK)
                  </a>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'master' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between bg-[#5C4326] text-white p-4 rounded-2xl">
              <div>
                <h2 className="font-display font-bold text-lg">Painel Mestre — Eduardo</h2>
                <p className="text-xs opacity-80">Controle de assinaturas, imagens, galeria e prompt da IA</p>
              </div>
              <button
                onClick={() => setActiveTab('devocional')}
                className="px-3 py-1.5 bg-white/20 rounded-lg text-xs font-semibold"
              >
                Sair do Painel
              </button>
            </div>

            <div className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-base">Escudo do Veritas & Logo do Projeto (Nuvem)</h3>
              <p className="text-xs opacity-75">Ao carregar aqui, as imagens ficam salvas no banco de dados na nuvem para todos os celulares.</p>
              <div className="flex flex-wrap gap-3">
                <label className="px-4 py-2 bg-[#6E4E2E] text-white rounded-xl text-xs font-semibold cursor-pointer">
                  Carregar Escudo Veritas
                  <input type="file" accept="image/*" onChange={(e) => handleBrandImageUpload(e, 'brasao')} className="hidden" />
                </label>
                <label className="px-4 py-2 bg-[#6E4E2E] text-white rounded-xl text-xs font-semibold cursor-pointer">
                  Carregar Logo TOC TOC
                  <input type="file" accept="image/*" onChange={(e) => handleBrandImageUpload(e, 'toctoc')} className="hidden" />
                </label>
              </div>
            </div>

            <div className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-base">Editar Textos da Aba Projeto (Salvo na Nuvem)</h3>
              <p className="text-xs opacity-75">Altere qualquer texto abaixo; ao sair do campo, ele é salvo automaticamente no Firebase.</p>
              <div>
                <label className="block text-xs font-semibold mb-1">Título do Projeto</label>
                <input
                  type="text"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  onBlur={(e) => syncSettingsToCloud({ projectTitle: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Subtítulo / Idealizador</label>
                <input
                  type="text"
                  value={projectSubtitle}
                  onChange={(e) => setProjectSubtitle(e.target.value)}
                  onBlur={(e) => syncSettingsToCloud({ projectSubtitle: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Texto de Apresentação (Resumo)</label>
                <textarea
                  rows={5}
                  value={projectSummary}
                  onChange={(e) => setProjectSummary(e.target.value)}
                  onBlur={(e) => syncSettingsToCloud({ projectSummary: e.target.value })}
                  className="w-full p-3 text-xs rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Texto Completo na Íntegra</label>
                <textarea
                  rows={8}
                  value={projectFullText}
                  onChange={(e) => setProjectFullText(e.target.value)}
                  onBlur={(e) => syncSettingsToCloud({ projectFullText: e.target.value })}
                  className="w-full p-3 text-xs rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                />
              </div>
            </div>

            <div className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base">Sistema de Cobrança Anual</h3>
                  <p className="text-xs opacity-75">Ative quando quiser começar a cobrar anuidade após 3 dias</p>
                </div>
                <input
                  type="checkbox"
                  checked={billingEnabled}
                  onChange={(e) => {
                    setBillingEnabled(e.target.checked);
                    syncSettingsToCloud({ billingEnabled: e.target.checked });
                  }}
                  className="w-5 h-5 accent-[#6E4E2E]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Valor da Anuidade (R$)</label>
                  <input
                    type="text"
                    value={annualPrice}
                    onChange={(e) => setAnnualPrice(e.target.value)}
                    onBlur={(e) => syncSettingsToCloud({ annualPrice: e.target.value })}
                    className="w-full px-3 py-1.5 text-sm rounded-lg border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Alterar Senha Mestre</label>
                  <input
                    type="text"
                    value={masterPin}
                    onChange={(e) => setMasterPin(e.target.value)}
                    onBlur={(e) => syncSettingsToCloud({ masterPin: e.target.value })}
                    className="w-full px-3 py-1.5 text-sm rounded-lg border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                  />
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider opacity-75 mb-2">
                  Usuários Cadastrados na Nuvem ({membersList.length})
                </h4>
                {membersList.length === 0 ? (
                  <p className="text-xs italic opacity-70">Nenhum usuário cadastrado ainda.</p>
                ) : (
                  <div className="space-y-2">
                    {membersList.map((m) => (
                      <div key={m.email} className="p-3 rounded-xl border border-[#D8C8AE] dark:border-[#2E2924] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-bold">{m.nome} {m.igreja ? `(${m.igreja})` : ''}</p>
                          <p className="opacity-75">
                            {m.email} • Nasc.: {m.nascimento || '—'} • Vence em: {m.expiraEm}
                          </p>
                        </div>
                        <button
                          onClick={() => activateMemberYear(m)}
                          className="px-3 py-1.5 bg-emerald-700 text-white rounded-lg font-semibold"
                        >
                          {m.status === 'active' ? 'Ativo (+1 Ano)' : 'Liberar +1 Ano'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="font-bold text-base">Editar Fotos do Mural TOC TOC da Alegria</h3>
                <p className="text-xs opacity-75">As fotos são otimizadas automaticamente, salvas na nuvem e você pode editar a legenda de cada uma abaixo.</p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="Legenda para a próxima foto (opcional)"
                  value={newPhotoCaption}
                  onChange={(e) => setNewPhotoCaption(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                />
                <label className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#6E4E2E] text-white rounded-xl text-xs font-semibold cursor-pointer shrink-0">
                  <Plus className="w-4 h-4" /> Adicionar Foto
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                {gallery.map((g) => (
                  <div key={g.id} className="relative rounded-xl overflow-hidden border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412] p-2 space-y-2">
                    <div className="relative">
                      <img src={g.url} alt={g.caption} className="w-full h-36 object-cover rounded-lg" />
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(g.id)}
                        className="absolute top-2 right-2 p-1.5 bg-red-600 text-white rounded-full shadow"
                        title="Excluir foto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase opacity-60 mb-1">Legenda desta foto:</label>
                      <input
                        type="text"
                        value={g.caption}
                        onChange={(e) => updatePhotoCaption(g.id, e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#D4C3A8] dark:border-[#362F29] bg-white dark:bg-[#1E1A17]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D8C8AE] dark:border-[#332C26] rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-base">Chaves de IA (Gemini + Reserva Groq) & Prompt Teológico</h3>
              <div>
                <label className="block text-xs font-semibold mb-1">Chave API Google AI Studio (Gemini)</label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  onBlur={(e) => syncSettingsToCloud({ apiKey: e.target.value.trim() })}
                  placeholder="Cole sua chave AIzaSy..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Chave API Groq (Reserva Gratuita e Rápida)</label>
                <input
                  type="password"
                  value={groqApiKey}
                  onChange={(e) => setGroqApiKey(e.target.value)}
                  onBlur={(e) => syncSettingsToCloud({ groqApiKey: e.target.value.trim() })}
                  placeholder="Cole sua chave gsk_..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                />
                <p className="text-[11px] opacity-70 mt-1">
                  Se o Gemini demorar mais de 12s ou der erro 503, o Veritas usa a Groq automaticamente.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Prompt Mestre (Regras da IA)</label>
                <textarea
                  rows={8}
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  onBlur={(e) => syncSettingsToCloud({ systemPrompt: e.target.value })}
                  className="w-full p-3 text-xs font-mono rounded-xl border border-[#D4C3A8] dark:border-[#362F29] bg-[#FAF6EE] dark:bg-[#161412]"
                />
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="py-4 text-center text-xs opacity-75 border-t border-[#D8CCB8] dark:border-[#2E2924] print:hidden">
        <div className="inline-flex items-center gap-2">
          <span>Veritas v1.6.1</span>
          <span>•</span>
          {cloudConnected ? (
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
              <Cloud className="w-3.5 h-3.5" />
              Nuvem Ativa
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
              <CloudOff className="w-3.5 h-3.5" />
              Conectando...
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}