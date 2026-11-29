import type { WidgetPayload, WidgetItem } from '../lib/widgetPayload';
import {
  renderWidget,
  TeamWidget,
  TodayWidget,
  WIDGET_TEAM,
} from './AndroidWidgets';
import { LIGHT } from './widgetStyles';

const NOW = Date.parse('2026-11-29T10:00:00-03:00');

const item = (over: Partial<WidgetItem>): WidgetItem => ({
  id: '1',
  sport: 'futebol',
  competition: 'Brasileirão',
  startsAt: '2026-11-29T16:00:00-03:00',
  endsAt: '2026-11-29T18:00:00-03:00',
  status: 'scheduled',
  title: 'Coritiba × Flamengo',
  home: { code: 'CFC', name: 'Coritiba', color: '#15803d' },
  away: { code: 'FLA', name: 'Flamengo', color: '#dc2626' },
  score: null,
  channels: ['Premiere', 'TV Globo', 'Globoplay'],
  favorite: false,
  ...over,
  path: over.path ?? `/match/${over.id ?? '1'}`,
});

const payload = (items: WidgetItem[]): WidgetPayload => ({
  version: 1,
  updatedAt: '2026-11-29T13:00:00.000Z',
  items,
});

type Tree = { type: string; props: unknown; children?: Tree[] };

/** The library's own JSX → widget tree, as the launcher gets it. */
const { buildWidgetTree } = jest.requireActual<{
  buildWidgetTree: (element: React.JSX.Element) => Tree;
}>('react-native-android-widget/lib/commonjs/api/build-widget-tree');

/** Every text of a widget tree, in order. */
function texts(tree: Tree): string[] {
  const own =
    tree.type === 'TextWidget' &&
    typeof tree.props === 'object' &&
    tree.props &&
    'text' in tree.props
      ? [String(tree.props.text)]
      : [];
  return [...own, ...(tree.children ?? []).flatMap(texts)];
}

/** The deep links a tree opens. */
function links(tree: Tree): string[] {
  const props = tree.props as {
    clickAction?: string;
    clickActionData?: { uri?: string };
  };
  const own =
    props.clickAction === 'OPEN_URI' && props.clickActionData?.uri
      ? [props.clickActionData.uri]
      : [];
  return [...own, ...(tree.children ?? []).flatMap(links)];
}

describe('Android widgets', () => {
  it('lists the day by time with the channel, live first, as many as fit', () => {
    // By time, as buildWidgetPayload saves them.
    const data = payload([
      item({
        id: '0',
        startsAt: '2026-11-29T09:00:00-03:00',
        endsAt: '2026-11-29T11:00:00-03:00',
        status: 'live',
        score: '1 × 1',
        title: 'Everton × Liverpool',
        home: { code: 'EVE', name: 'Everton', color: '#1d4ed8' },
        away: { code: 'LIV', name: 'Liverpool', color: '#c8102e' },
        channels: ['Disney+'],
      }),
      item({ id: '1' }),
      item({
        id: '2',
        title: 'Mirassol × Athletico-PR',
        startsAt: '2026-11-29T18:30:00-03:00',
        endsAt: '2026-11-29T20:30:00-03:00',
        favorite: true,
        channels: ['Premiere'],
      }),
    ]);
    const tree = buildWidgetTree(
      <TodayWidget payload={data} now={NOW} heightDp={110} p={LIGHT} />,
    );
    const all = texts(tree);
    expect(all[0]).toBe('Jogos de hoje');
    // 110 dp hold 2 rows: the third is counted in the header.
    expect(all).toContain('+1');
    expect(all).toContain('Everton 1 × 1 Liverpool');
    expect(all).toContain('Disney+');
    expect(all).toContain('Premiere · TV Globo');
    expect(links(tree)).toContain('where-to-watch://match/0');
  });

  it('asks to open the app before any data', () => {
    const tree = buildWidgetTree(
      <TodayWidget payload={null} now={NOW} heightDp={200} p={LIGHT} />,
    );
    expect(texts(tree)).toContain('Abra o app para carregar os jogos.');
  });

  it('shows the favorite’s next game, or asks for a favorite', () => {
    const fav = payload([
      item({ favorite: true, title: 'Coritiba × Flamengo' }),
    ]);
    const tree = buildWidgetTree(
      <TeamWidget payload={fav} now={NOW} p={LIGHT} />,
    );
    expect(texts(tree)).toEqual(
      expect.arrayContaining([
        'Seu time',
        'CFC',
        'FLA',
        'Hoje · 16:00',
        'Premiere · TV Globo',
      ]),
    );
    const none = buildWidgetTree(
      <TeamWidget payload={payload([])} now={NOW} p={LIGHT} />,
    );
    expect(texts(none)).toContain('Escolha um time favorito no app.');
    expect(links(none)).toEqual(['where-to-watch://configuracoes']);
  });

  it('gives the launcher a light and a dark version', () => {
    const both = renderWidget(WIDGET_TEAM, payload([]), NOW, 110);
    expect(both.light).toBeTruthy();
    expect(both.dark).toBeTruthy();
  });
});
