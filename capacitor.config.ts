import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.onlinesites.lezzetkapisi',
  appName: 'Lezzet Kapısı',
  webDir: 'out',
  server: {
    url: 'https://onlinesites.netlify.app/courier',
    cleartext: true,
    allowNavigation: ['onlinesites.netlify.app']
  }
};

export default config;
