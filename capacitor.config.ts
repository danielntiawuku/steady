/**
 * Capacitor configuration for packaging Steady as an offline Android APK.
 * Build the static web bundle first with:
 *   CAPACITOR_BUILD=true npm run build
 * Then sync into the Android project with:
 *   npx cap sync android
 */
const capacitorConfig = {
  appId: 'app.steady.journal',
  appName: 'Steady',
  webDir: 'out',
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
    backgroundColor: '#f7f5ef',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_steady',
      iconColor: '#3e6250',
    },
  },
};

export default capacitorConfig;
