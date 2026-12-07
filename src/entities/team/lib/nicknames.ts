import { normalizeForSearch } from '@/shared/lib/search';
import { getTeamName } from '@/shared/lib/teamName';

/** How Portuguese joins the nickname: "do Mengão", "da Chape", "dos Reds". */
type Article = 'do' | 'da' | 'dos';

export interface Nickname {
  name: string;
  article: Article;
}

/**
 * Football clubs by the name fans call them with pride (no rival's
 * mockery), keyed by their short name as the app shows it, normalized.
 * Reviewed by the owner on 2026-12-07. A club not here gets the plain
 * reminder; the map is by name, so a club relegated and back keeps it.
 */
const NICKNAMES: Record<string, Nickname> = {
  // Brasileirão and the state leagues
  flamengo: { name: 'Mengão', article: 'do' },
  palmeiras: { name: 'Verdão', article: 'do' },
  corinthians: { name: 'Timão', article: 'do' },
  'sao paulo': { name: 'Tricolor', article: 'do' },
  santos: { name: 'Peixe', article: 'do' },
  vasco: { name: 'Vascão', article: 'do' },
  botafogo: { name: 'Fogão', article: 'do' },
  fluminense: { name: 'Flu', article: 'do' },
  gremio: { name: 'Imortal', article: 'do' },
  internacional: { name: 'Colorado', article: 'do' },
  'atletico-mg': { name: 'Galo', article: 'do' },
  cruzeiro: { name: 'Cabuloso', article: 'do' },
  'athletico-pr': { name: 'Furacão', article: 'do' },
  coritiba: { name: 'Coxa', article: 'do' },
  bahia: { name: 'Esquadrão', article: 'do' },
  vitoria: { name: 'Leão da Barra', article: 'do' },
  bragantino: { name: 'Massa Bruta', article: 'do' },
  mirassol: { name: 'Leão Caipira', article: 'do' },
  remo: { name: 'Leão Azul', article: 'do' },
  chapecoense: { name: 'Chape', article: 'da' },
  sport: { name: 'Leão da Ilha', article: 'do' },
  fortaleza: { name: 'Leão do Pici', article: 'do' },
  ceara: { name: 'Vozão', article: 'do' },
  juventude: { name: 'Ju', article: 'do' },
  goias: { name: 'Esmeraldino', article: 'do' },
  'atletico-go': { name: 'Dragão', article: 'do' },
  'america-mg': { name: 'Coelho', article: 'do' },
  cuiaba: { name: 'Dourado', article: 'do' },
  criciuma: { name: 'Tigre', article: 'do' },
  avai: { name: 'Leão da Ilha', article: 'do' },
  'ponte preta': { name: 'Macaca', article: 'da' },
  guarani: { name: 'Bugre', article: 'do' },
  paysandu: { name: 'Papão', article: 'do' },
  nautico: { name: 'Timbu', article: 'do' },
  'santa cruz': { name: 'Cobra Coral', article: 'da' },
  crb: { name: 'Galo da Pajuçara', article: 'do' },
  novorizontino: { name: 'Tigre do Vale', article: 'do' },
  'vila nova': { name: 'Tigre', article: 'do' },
  'operario-pr': { name: 'Fantasma', article: 'do' },
  // Premier League
  arsenal: { name: 'Gunners', article: 'dos' },
  liverpool: { name: 'Reds', article: 'dos' },
  chelsea: { name: 'Blues', article: 'dos' },
  'manchester city': { name: 'City', article: 'do' },
  'manchester united': { name: 'United', article: 'do' },
  tottenham: { name: 'Spurs', article: 'dos' },
  newcastle: { name: 'Magpies', article: 'dos' },
  everton: { name: 'Toffees', article: 'dos' },
  // La Liga
  barcelona: { name: 'Barça', article: 'do' },
  'real madrid': { name: 'Merengue', article: 'do' },
  'atletico de madrid': { name: 'Atleti', article: 'do' },
  villarreal: { name: 'Submarino Amarelo', article: 'do' },
  'athletic bilbao': { name: 'Leões de Bilbao', article: 'dos' },
  // Campeonato Italiano
  juventus: { name: 'Juve', article: 'da' },
  internazionale: { name: 'Inter', article: 'da' },
  milan: { name: 'Rossoneri', article: 'dos' },
  roma: { name: 'Giallorossi', article: 'dos' },
  lazio: { name: 'Biancocelesti', article: 'dos' },
  fiorentina: { name: 'Viola', article: 'da' },
  atalanta: { name: 'Dea', article: 'da' },
};

/** The club's nickname, or null for a club without one in the list. */
export function getNickname(teamName: string): Nickname | null {
  return NICKNAMES[normalizeForSearch(getTeamName(teamName))] ?? null;
}

/**
 * A reminder title in the fans' voice. The variant comes from a stable seed
 * (the match id), so the same game always gets the same title: a changed
 * title would reschedule the reminder on every refresh.
 */
export function nicknameTitle(
  nickname: Nickname,
  seed: string,
  leadMinutes: number,
): string {
  const { name, article } = nickname;
  const variants = [
    `Vai começar o jogo ${article} ${name}!`,
    `Daqui a ${leadMinutes} min tem ${name}!`,
    `Prepara o sofá: jogo ${article} ${name}!`,
    `Bora, ${name}! Falta meia hora.`,
  ];
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return variants[hash % variants.length] ?? variants[0] ?? name;
}
