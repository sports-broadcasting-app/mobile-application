import SwiftUI
import WidgetKit

/// The Onde Passa widgets: "Jogos de hoje" and "Seu time".
@main
struct OndePassaWidgets: WidgetBundle {
  var body: some Widget {
    TodayWidget()
    TeamWidget()
  }
}
