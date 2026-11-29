// The iOS home-screen and lock-screen widgets (WidgetKit, Swift), linked into
// the Xcode project by @bacons/apple-targets on `expo prebuild`. They read
// the payload the app writes to the shared App Group (see
// src/features/home-widget/api/widgetBridge.ios.ts).

/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'OndePassaWidget',
  displayName: 'Onde Passa',
  bundleIdentifier: '.widget',
  // containerBackground and the lock-screen families need iOS 17.
  deploymentTarget: '17.0',
  images: {
    // The app icon, small, in the widgets' header.
    AppLogo: '../../assets/icon.png',
  },
  colors: {
    $accent: { light: '#16a34a', dark: '#22c55e' },
    $widgetBackground: { light: '#ffffff', dark: '#141d2e' },
    textPrimary: { light: '#111827', dark: '#f1f5f9' },
    textSecondary: { light: '#6b7280', dark: '#8b94a6' },
    textTertiary: { light: '#9ca3af', dark: '#64748b' },
    channel: { light: '#15803d', dark: '#4ade80' },
    live: { light: '#dc2626', dark: '#ef4444' },
    divider: { light: '#f1f5f9', dark: '#1b2740' },
  },
  entitlements: {
    'com.apple.security.application-groups':
      config.ios.entitlements['com.apple.security.application-groups'],
  },
});
