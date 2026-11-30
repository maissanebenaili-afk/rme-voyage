/**
 * Lit une phrase libre (« je pars de Lyon à Nador le 15 août ») et en tire
 * un départ, une arrivée et, si elle est claire, une date. Fonction pure :
 * pas de réseau, pas d'IA, donc instantanée et gratuite.
 *
 * Elle comprend le français, l'anglais et l'espagnol. Si elle ne comprend
 * pas (ou pas assez), elle rend `null` : l'accueil passe alors la phrase à
 * Hadak (l'assistant IA) au lieu de deviner. Une date ambiguë (« fin juillet »)
 * est ignorée, jamais inventée.
 */
export type TripSentence = {
  from: string;
  to: string;
  /** AAAA-MM-JJ, seulement si le jour est écrit en toutes lettres ou en chiffres. */
  date?: string;
};

const MONTHS: Record<string, number> = {
  janvier: 1, january: 1, enero: 1,
  fevrier: 2, february: 2, febrero: 2,
  mars: 3, march: 3, marzo: 3,
  avril: 4, april: 4, abril: 4,
  mai: 5, may: 5, mayo: 5,
  juin: 6, june: 6, junio: 6,
  juillet: 7, july: 7, julio: 7,
  aout: 8, august: 8, agosto: 8,
  septembre: 9, september: 9, septiembre: 9,
  octobre: 10, october: 10, octubre: 10,
  novembre: 11, november: 11, noviembre: 11,
  decembre: 12, december: 12, diciembre: 12,
};

const MONTH_WORDS = Object.keys(MONTHS).join('|');
const pad = (n: number) => String(n).padStart(2, '0');

/** Sans accents, pour comparer ; la longueur ne change pas (NFD puis retrait des marques). */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function realDate(year: number, month: number, day: number): string | undefined {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return undefined;
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Sans année écrite : l'année en cours, ou la suivante si le jour est déjà passé. */
function withYear(month: number, day: number, today: Date): string | undefined {
  const year = today.getUTCFullYear();
  const here = realDate(year, month, day);
  if (!here) return undefined;
  const todayIso = `${year}-${pad(today.getUTCMonth() + 1)}-${pad(today.getUTCDate())}`;
  return here >= todayIso ? here : realDate(year + 1, month, day);
}

/** Retire la date de la phrase et la rend ; une date incertaine est retirée sans être rendue. */
function takeDate(text: string, today: Date): { rest: string; date?: string } {
  const folded = fold(text);
  const patterns: { re: RegExp; read: (m: RegExpMatchArray) => string | undefined }[] = [
    { re: /\b(\d{4})-(\d{2})-(\d{2})\b/, read: (m) => realDate(+m[1], +m[2], +m[3]) },
    {
      re: /\b(?:le |el |on |the )?(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}))?\b/,
      read: (m) => (m[3] ? realDate(+m[3], +m[2], +m[1]) : withYear(+m[2], +m[1], today)),
    },
    {
      re: new RegExp(`\\b(?:le |el |on |the )?(\\d{1,2})(?:er)? (?:de )?(${MONTH_WORDS})(?: (?:de )?(\\d{4}))?\\b`),
      read: (m) => (m[3] ? realDate(+m[3], MONTHS[m[2]], +m[1]) : withYear(MONTHS[m[2]], +m[1], today)),
    },
    // « en août », « fin juillet » : un mois sans jour. On l'enlève, on ne l'invente pas.
    { re: new RegExp(`\\b(?:(?:en|in|durante|fin|debut|mi|a la fin de|au mois de)\\s+)+(?:${MONTH_WORDS})\\b`), read: () => undefined },
  ];
  for (const { re, read } of patterns) {
    const m = folded.match(re);
    if (m && m.index !== undefined) {
      const rest = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
      return { rest, date: read(m) };
    }
  }
  return { rest: text.trim() };
}

/** Coupe une destination dès qu'un complément de phrase commence (« avec », « pour 4 »…). */
const TAIL = /\s+(?:avec|pour|en (?:voiture|ferry|bateau|avion|famille|coche)|with|by (?:car|ferry)|for|con|para|et|and|y)(?:\s.*)?$/i;

// Les articles ne sont jamais retirés : « Le Havre » et « La Rochelle » sont des villes.
function cleanPlace(raw: string): string {
  return raw
    .replace(TAIL, '')
    .replace(/[.!?,;:]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function validPlace(p: string): boolean {
  return p.length >= 2 && p.length <= 60 && /\p{L}/u.test(p) && !/\d/.test(p);
}

const SPLITTERS: RegExp[] = [
  // « de Lyon à Nador », « from Lyon to Nador », « desde Lyon hasta Nador »
  /(?:^|\s)(?:de|depuis|from|desde)\s+(.+?)\s+(?:à|a|vers|pour|jusqu'à|jusqu'a|au|to|hasta|para)\s+(.+)$/i,
  // « Lyon → Nador », « Lyon - Nador »
  /^(.+?)\s*(?:→|->|=>|—|–|\s-\s)\s*(.+)$/,
  // « Lyon vers Nador », « Lyon to Nador »
  /^(.+?)\s+(?:vers|to|hasta)\s+(.+)$/i,
];

export function parseTripSentence(text: string, today: Date = new Date()): TripSentence | null {
  const input = text.replace(/\s+/g, ' ').trim();
  if (input.length < 5 || input.length > 200) return null;

  const { rest, date } = takeDate(input, today);

  for (const splitter of SPLITTERS) {
    const m = rest.match(splitter);
    if (!m) continue;
    const from = cleanPlace(m[1]);
    const to = cleanPlace(m[2]);
    if (!validPlace(from) || !validPlace(to) || fold(from) === fold(to)) continue;
    return date ? { from, to, date } : { from, to };
  }
  return null;
}
