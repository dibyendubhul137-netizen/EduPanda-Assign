// Capacitor configuration for Android & iOS packaging
// Install when ready to package native app:
//   npm install @capacitor/core @capacitor/cli @capacitor/android
//   npx cap add android && npm run build && npx cap sync android && npx cap open android

const config = {
  appId: 'com.dibyendutech.edupanda',
  appName: 'EduPanda Assign',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#faf7f6',
  },
};

export default config;
