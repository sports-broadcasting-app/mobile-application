import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { formatTime } from '@/shared/lib/date';
import {
  isLive,
  nextFavorite,
  visibleItems,
  type WidgetItem,
  type WidgetPayload,
  type WidgetTeam,
} from '../lib/widgetPayload';
import { dayLabel, whenLabel, WIDGET_SCHEME } from '../lib/widgetText';
import {
  circle,
  circleText,
  DARK,
  LIGHT,
  widgetStyles,
  type WidgetPalette,
} from './widgetStyles';

/** The two Android widgets, by the name declared in app.json. */
export const WIDGET_TODAY = 'OndePassaHoje';
export const WIDGET_TEAM = 'OndePassaTime';

/** Height a row of the list takes, in dp, to fit as many as the widget holds. */
const ROW_DP = 26;
const HEADER_DP = 52;

const open = (path: string) => ({
  clickAction: 'OPEN_URI',
  clickActionData: { uri: `${WIDGET_SCHEME}${path.replace(/^\//, '')}` },
});

function TeamCircle({ team, size }: { team: WidgetTeam; size: number }) {
  return (
    <FlexWidget style={circle(team.color, size)}>
      <TextWidget text={team.code} style={circleText(size)} />
    </FlexWidget>
  );
}

function Row({
  item,
  now,
  p,
}: {
  item: WidgetItem;
  now: number;
  p: WidgetPalette;
}) {
  const s = widgetStyles(p);
  const live = isLive(item, now);
  return (
    <FlexWidget style={s.row} {...open(item.path)}>
      <FlexWidget style={s.timeBox}>
        <TextWidget
          text={formatTime(item.startsAt)}
          style={live ? s.timeLive : s.time}
        />
      </FlexWidget>
      <FlexWidget style={s.titleBox}>
        <TextWidget
          text={
            live && item.score && item.home && item.away
              ? `${item.home.name} ${item.score} ${item.away.name}`
              : item.title
          }
          style={s.title}
          maxLines={1}
          truncate="END"
        />
      </FlexWidget>
      {item.favorite ? <TextWidget text="★ " style={s.favorite} /> : null}
      <TextWidget
        text={item.channels.slice(0, 2).join(' · ') || 'a definir'}
        style={s.channel}
        maxLines={1}
      />
    </FlexWidget>
  );
}

/** "Jogos de hoje": the day by time, as many rows as the widget holds. */
export function TodayWidget({
  payload,
  now,
  heightDp,
  p,
}: {
  payload: WidgetPayload | null;
  now: number;
  heightDp: number;
  p: WidgetPalette;
}) {
  const s = widgetStyles(p);
  const { day, items } = payload
    ? visibleItems(payload, now)
    : { day: 'today' as const, items: [] };
  const rows = Math.max(1, Math.floor((heightDp - HEADER_DP) / ROW_DP));
  const shown = items.slice(0, rows);
  return (
    <FlexWidget style={s.root} {...open('/')}>
      <FlexWidget style={s.header}>
        <TextWidget text={dayLabel(day, items, now)} style={s.headerTitle} />
        <TextWidget
          text={items.length > rows ? `+${items.length - rows}` : 'Onde Passa'}
          style={s.headerDetail}
        />
      </FlexWidget>
      {shown.length === 0 ? (
        <TextWidget
          text={
            payload
              ? 'Nenhum jogo das suas competições.'
              : 'Abra o app para carregar os jogos.'
          }
          style={s.empty}
        />
      ) : (
        shown.map((item) => <Row key={item.id} item={item} now={now} p={p} />)
      )}
    </FlexWidget>
  );
}

/** "Seu time": the favorite's live game, else its next one. */
export function TeamWidget({
  payload,
  now,
  p,
}: {
  payload: WidgetPayload | null;
  now: number;
  p: WidgetPalette;
}) {
  const s = widgetStyles(p);
  const item = payload ? nextFavorite(payload, now) : null;
  if (!item || !item.home || !item.away) {
    return (
      <FlexWidget style={s.root} {...open('/configuracoes')}>
        <TextWidget text="Seu time" style={s.headerTitle} />
        <FlexWidget style={s.spacer} />
        <TextWidget
          text="Escolha um time favorito no app."
          style={s.empty}
          maxLines={3}
        />
      </FlexWidget>
    );
  }
  const live = isLive(item, now);
  return (
    <FlexWidget style={s.root} {...open(item.path)}>
      <FlexWidget style={s.header}>
        <TextWidget text={live ? 'Agora' : 'Seu time'} style={s.headerTitle} />
        {live ? <TextWidget text="● AO VIVO" style={s.live} /> : null}
      </FlexWidget>
      <FlexWidget style={s.teams}>
        <TeamCircle team={item.home} size={30} />
        <TextWidget
          text={live && item.score ? item.score : '×'}
          style={live && item.score ? s.score : s.versus}
        />
        <TeamCircle team={item.away} size={30} />
      </FlexWidget>
      <TextWidget text={item.title} style={s.bigTitle} maxLines={2} />
      <TextWidget text={whenLabel(item, now)} style={s.when} />
      <FlexWidget style={s.spacer} />
      <TextWidget
        text={item.channels.slice(0, 2).join(' · ') || 'Transmissão a definir'}
        style={s.channel}
        maxLines={1}
      />
    </FlexWidget>
  );
}

/** Both themes: the launcher picks the one of the system. */
export function renderWidget(
  name: string,
  payload: WidgetPayload | null,
  now: number,
  heightDp: number,
) {
  if (name === WIDGET_TEAM) {
    return {
      light: <TeamWidget payload={payload} now={now} p={LIGHT} />,
      dark: <TeamWidget payload={payload} now={now} p={DARK} />,
    };
  }
  return {
    light: (
      <TodayWidget payload={payload} now={now} heightDp={heightDp} p={LIGHT} />
    ),
    dark: (
      <TodayWidget payload={payload} now={now} heightDp={heightDp} p={DARK} />
    ),
  };
}
