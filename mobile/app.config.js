const fs = require('fs');
const path = require('path');
const settings = require('./app-settings');

const variant = process.env.EXPO_PUBLIC_APP_VARIANT === 'admin' ? 'admin' : 'farmer';
const app = settings[variant];
const googleServices = './google-services.json';
const hasFirebase = fs.existsSync(path.join(__dirname, googleServices));
// Only local test builds talk to a computer over plain http.
const allowHttp = settings.apiUrl.startsWith('http://');

module.exports = {
  name: app.name,
  slug: app.slug,
  version: settings.version,
  orientation: 'portrait',
  icon: `./assets/icon-${variant}.png`,
  platforms: ['android', 'web'],
  android: {
    package: app.id,
    versionCode: settings.versionCode,
    adaptiveIcon: { foregroundImage: './assets/icon-foreground.png', backgroundColor: app.background },
    ...(hasFirebase && { googleServicesFile: googleServices }),
    allowBackup: false,
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
    ],
  },
  plugins: [
    'expo-font',
    'expo-asset',
    ['expo-splash-screen', { image: './assets/logo.png', imageWidth: 160, backgroundColor: app.background }],
    ['expo-image-picker', { cameraPermission: 'Take photos of your crop to send in the chat.' }],
    ['expo-audio', { microphonePermission: 'Record voice messages to send in the chat.', enableBackgroundPlayback: false }],
    ['expo-notifications', { icon: './assets/notification.png', color: '#2f5a37', defaultChannel: 'messages' }],
    ['expo-build-properties', { android: { usesCleartextTraffic: allowHttp } }],
  ],
  extra: { notifications: hasFirebase },
};
