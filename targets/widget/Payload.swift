import Foundation

/// The payload the app writes to the App Group (key "payload"), as
/// src/features/home-widget/lib/widgetPayload.ts builds it.
struct WidgetTeam: Codable {
  let code: String
  let name: String
  let color: String
}

struct WidgetItem: Codable, Identifiable {
  let id: String
  let path: String
  let sport: String
  let competition: String
  let startsAt: String
  let endsAt: String
  let status: String
  let title: String
  let home: WidgetTeam?
  let away: WidgetTeam?
  let score: String?
  let channels: [String]
  let favorite: Bool

  var start: Date { Payload.parse(startsAt) ?? .distantFuture }
  var end: Date { Payload.parse(endsAt) ?? .distantFuture }

  /// Live by the data, or by the clock between its start and expected end.
  func isLive(at now: Date) -> Bool {
    if status == "live" { return true }
    if status != "scheduled" { return false }
    return now >= start && now < end
  }

  func isOver(at now: Date) -> Bool { status == "finished" || now >= end }

  /// "where-to-watch://match/123", the screen a tap opens.
  var url: URL? { URL(string: "where-to-watch://" + path.drop(while: { $0 == "/" })) }

  var channelText: String {
    channels.isEmpty ? "a definir" : channels.prefix(2).joined(separator: " · ")
  }
}

struct Payload: Codable {
  let version: Int
  let updatedAt: String
  let items: [WidgetItem]

  static let appGroup = "group.com.diego-serrat.wheretowatch"

  static func load() -> Payload? {
    guard
      let text = UserDefaults(suiteName: appGroup)?.string(forKey: "payload"),
      let data = text.data(using: .utf8)
    else { return nil }
    return try? JSONDecoder().decode(Payload.self, from: data)
  }

  private static let iso: ISO8601DateFormatter = {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return formatter
  }()
  private static let isoPlain = ISO8601DateFormatter()

  static func parse(_ text: String) -> Date? {
    iso.date(from: text) ?? isoPlain.date(from: text)
  }

  enum Day { case today, tomorrow, later }

  /// Mirrors `visibleItems`: today's items not over (live first); with none
  /// left today, the next day that has some.
  func visible(at now: Date) -> (day: Day, items: [WidgetItem]) {
    let calendar = Calendar.current
    let ahead = items.filter { !$0.isOver(at: now) }
    let todays = ahead.filter { calendar.isDate($0.start, inSameDayAs: now) }
    if !todays.isEmpty {
      let live = todays.filter { $0.isLive(at: now) }
      let rest = todays.filter { !$0.isLive(at: now) }
      return (.today, live + rest)
    }
    guard let next = ahead.first else { return (.today, []) }
    let sameDay = ahead.filter { calendar.isDate($0.start, inSameDayAs: next.start) }
    return (calendar.isDateInTomorrow(next.start) ? .tomorrow : .later, sameDay)
  }

  /// Mirrors `nextFavorite`: a favorite's live game, else its next one.
  func favorite(at now: Date) -> WidgetItem? {
    let ahead = items.filter { $0.favorite && !$0.isOver(at: now) }
    return ahead.first { $0.isLive(at: now) } ?? ahead.first
  }

  /// When what a widget shows changes on its own: starts, ends, midnight.
  func changes(after now: Date) -> [Date] {
    let horizon = now.addingTimeInterval(12 * 3600)
    var dates = items.flatMap { [$0.start, $0.end] }.filter { $0 > now && $0 < horizon }
    if let midnight = Calendar.current.nextDate(
      after: now, matching: DateComponents(hour: 0, minute: 0), matchingPolicy: .nextTime)
    {
      dates.append(midnight)
    }
    return Array(Set(dates)).sorted().prefix(30).map { $0 }
  }
}

enum Format {
  private static let time: DateFormatter = {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "pt_BR")
    formatter.dateFormat = "HH:mm"
    return formatter
  }()
  private static let weekday: DateFormatter = {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "pt_BR")
    formatter.dateFormat = "EEE d"
    return formatter
  }()

  static func hour(_ date: Date) -> String { time.string(from: date) }

  /// "Ao vivo", "Hoje · 18:30", "Amanhã · 16:00", "qua 2 · 16:00".
  static func when(_ item: WidgetItem, at now: Date) -> String {
    if item.isLive(at: now) { return "Ao vivo" }
    let calendar = Calendar.current
    if calendar.isDate(item.start, inSameDayAs: now) { return "Hoje · \(hour(item.start))" }
    if calendar.isDateInTomorrow(item.start) { return "Amanhã · \(hour(item.start))" }
    return "\(weekday.string(from: item.start).replacingOccurrences(of: ".", with: "")) · \(hour(item.start))"
  }

  /// The list's title: "Jogos de hoje", "Amanhã" or "Jogos · qua 2".
  static func title(_ day: Payload.Day, first: WidgetItem?) -> String {
    switch day {
    case .today: return "Jogos de hoje"
    case .tomorrow: return "Amanhã"
    case .later:
      guard let first else { return "Jogos" }
      return "Jogos · " + weekday.string(from: first.start).replacingOccurrences(of: ".", with: "")
    }
  }
}
