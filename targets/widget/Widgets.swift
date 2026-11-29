import SwiftUI
import WidgetKit

// MARK: - Timeline

struct GamesEntry: TimelineEntry {
  let date: Date
  let payload: Payload?
}

/// One entry now and one at each start, end and midnight of the next 12 h,
/// so "18:30" turns into "AO VIVO" and the day rolls over by itself. The app
/// reloads the timelines whenever it saves new data.
struct GamesProvider: TimelineProvider {
  func placeholder(in context: Context) -> GamesEntry {
    GamesEntry(date: Date(), payload: nil)
  }

  func getSnapshot(in context: Context, completion: @escaping (GamesEntry) -> Void) {
    completion(GamesEntry(date: Date(), payload: Payload.load()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<GamesEntry>) -> Void) {
    let now = Date()
    let payload = Payload.load()
    let dates = [now] + (payload?.changes(after: now) ?? [])
    let entries = dates.map { GamesEntry(date: $0, payload: payload) }
    // Read the payload again in 30 min in case the app saved while closed.
    completion(Timeline(entries: entries, policy: .after(now.addingTimeInterval(30 * 60))))
  }
}

// MARK: - Pieces

struct TeamCircle: View {
  let team: WidgetTeam
  var size: CGFloat = 28

  var body: some View {
    ZStack {
      Circle().fill(Color(hex: team.color))
      Text(team.code)
        .font(.system(size: size * 0.32, weight: .heavy))
        .foregroundStyle(.white)
        .minimumScaleFactor(0.6)
    }
    .frame(width: size, height: size)
  }
}

struct Header: View {
  let title: String
  var detail: String? = nil
  var live = false

  var body: some View {
    HStack(spacing: 6) {
      Image("AppLogo").resizable().frame(width: 16, height: 16).clipShape(RoundedRectangle(cornerRadius: 4))
      Text(title).font(.system(size: 13, weight: .bold)).foregroundStyle(Color("textPrimary"))
      Spacer(minLength: 4)
      if live {
        Text("● AO VIVO").font(.system(size: 10, weight: .heavy)).foregroundStyle(Color("live"))
      } else if let detail {
        Text(detail).font(.system(size: 11)).foregroundStyle(Color("textSecondary"))
      }
    }
  }
}

struct GameRow: View {
  let item: WidgetItem
  let now: Date
  var compact = false

  var body: some View {
    let live = item.isLive(at: now)
    let size: CGFloat = compact ? 12 : 13
    HStack(spacing: 8) {
      Text(Format.hour(item.start))
        .font(.system(size: size, weight: .bold).monospacedDigit())
        .foregroundStyle(live ? Color("live") : Color("textPrimary"))
        .frame(width: 40, alignment: .leading)
      HStack(spacing: 3) {
        Text(live && item.score != nil && item.home != nil && item.away != nil
          ? "\(item.home!.name) \(item.score!) \(item.away!.name)" : item.title)
          .font(.system(size: size, weight: .semibold))
          .foregroundStyle(Color("textPrimary"))
          .lineLimit(1)
        if item.favorite {
          Text("★").font(.system(size: 10)).foregroundStyle(Color.accentColor)
        }
      }
      Spacer(minLength: 4)
      Text(item.channelText)
        .font(.system(size: 11, weight: .bold))
        .foregroundStyle(Color("channel"))
        .lineLimit(1)
    }
  }
}

struct Empty: View {
  let text: String
  var body: some View {
    Text(text).font(.system(size: 12)).foregroundStyle(Color("textSecondary"))
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}

// MARK: - "Jogos de hoje"

struct TodayView: View {
  @Environment(\.widgetFamily) var family
  let entry: GamesEntry

  var body: some View {
    let now = entry.date
    let visible = entry.payload?.visible(at: now) ?? (.today, [])
    let rows = family == .systemLarge ? 8 : 4
    let shown = Array(visible.items.prefix(rows))
    let extra = visible.items.count - shown.count

    if family == .systemSmall {
      SmallGameView(item: visible.items.first, now: now, title: "Agora", empty: entry.payload == nil)
    } else {
      VStack(alignment: .leading, spacing: family == .systemLarge ? 8 : 5) {
        Header(
          title: Format.title(visible.day, first: visible.items.first),
          detail: extra > 0 ? "+\(extra)" : nil)
        if shown.isEmpty {
          Empty(text: entry.payload == nil
            ? "Abra o app para carregar os jogos."
            : "Nenhum jogo das suas competições.")
        } else {
          ForEach(shown) { item in
            if let url = item.url {
              Link(destination: url) { GameRow(item: item, now: now, compact: family != .systemLarge) }
            } else {
              GameRow(item: item, now: now, compact: family != .systemLarge)
            }
          }
          Spacer(minLength: 0)
        }
      }
    }
  }
}

/// The small widget: one game, big. Used by both widgets.
struct SmallGameView: View {
  let item: WidgetItem?
  let now: Date
  let title: String
  var empty = false
  var emptyText = "Nenhum jogo das suas competições."

  var body: some View {
    if let item {
      let live = item.isLive(at: now)
      VStack(alignment: .leading, spacing: 6) {
        Header(title: live ? "Agora" : title, live: live)
        Spacer(minLength: 0)
        if let home = item.home, let away = item.away {
          HStack(spacing: 6) {
            TeamCircle(team: home, size: 28)
            Text(live ? (item.score ?? "×") : "×")
              .font(.system(size: live ? 18 : 12, weight: live ? .heavy : .regular))
              .foregroundStyle(live ? Color("textPrimary") : Color("textTertiary"))
            TeamCircle(team: away, size: 28)
          }
        }
        Text(item.home == nil ? item.title : (item.favorite ? favoriteName(item) : item.title))
          .font(.system(size: 14, weight: .bold))
          .foregroundStyle(Color("textPrimary"))
          .lineLimit(2)
        Text(Format.when(item, at: now))
          .font(.system(size: 12))
          .foregroundStyle(live ? Color("live") : Color("textSecondary"))
        Spacer(minLength: 0)
        Text(item.channelText)
          .font(.system(size: 11, weight: .bold))
          .foregroundStyle(Color("channel"))
          .lineLimit(1)
      }
      .widgetURL(item.url)
    } else {
      VStack(alignment: .leading, spacing: 6) {
        Header(title: title)
        Empty(text: empty ? "Abra o app para carregar os jogos." : emptyText)
      }
    }
  }

  /// The game from the favorite's side: "Athletico-PR" for Mirassol × Athletico-PR.
  private func favoriteName(_ item: WidgetItem) -> String {
    item.title
  }
}

// MARK: - "Seu time"

struct TeamView: View {
  @Environment(\.widgetFamily) var family
  let entry: GamesEntry

  var body: some View {
    let now = entry.date
    let item = entry.payload?.favorite(at: now)
    switch family {
    case .accessoryRectangular:
      if let item {
        VStack(alignment: .leading, spacing: 1) {
          Text("\(Format.hour(item.start)) · \(item.channelText)")
            .font(.system(size: 12, weight: .semibold))
            .widgetAccentable()
          Text(item.isLive(at: now) && item.score != nil ? "\(item.title) \(item.score!)" : item.title)
            .font(.system(size: 14, weight: .bold))
            .lineLimit(2)
        }
        .widgetURL(item.url)
      } else {
        Text("Escolha seu time no Onde Passa").font(.system(size: 12))
      }
    default:
      SmallGameView(
        item: item, now: now, title: "Seu time", empty: entry.payload == nil,
        emptyText: "Escolha um time favorito no app.")
    }
  }
}

// MARK: - Widgets

struct TodayWidget: Widget {
  let kind = "JogosDeHoje"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: GamesProvider()) { entry in
      TodayView(entry: entry).containerBackground(Color("$widgetBackground"), for: .widget)
    }
    .configurationDisplayName("Jogos de hoje")
    .description("Os jogos do dia das suas competições, com o canal.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
  }
}

struct TeamWidget: Widget {
  let kind = "SeuTime"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: GamesProvider()) { entry in
      TeamView(entry: entry).containerBackground(Color("$widgetBackground"), for: .widget)
    }
    .configurationDisplayName("Seu time")
    .description("O próximo jogo do seu time, ou o placar ao vivo.")
    .supportedFamilies([.systemSmall, .accessoryRectangular])
  }
}

extension Color {
  /// "#16a34a" → Color; anything else is the app's first team color.
  init(hex: String) {
    var value: UInt64 = 0x1e40af
    let digits = hex.hasPrefix("#") ? String(hex.dropFirst()) : hex
    if digits.count == 6 { Scanner(string: digits).scanHexInt64(&value) }
    self.init(
      red: Double((value >> 16) & 0xff) / 255,
      green: Double((value >> 8) & 0xff) / 255,
      blue: Double(value & 0xff) / 255)
  }
}
