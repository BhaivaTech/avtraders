// Names, addresses and numbers used by both apps. Nothing here is secret:
// anything inside an app can be read by the person who installs it.
module.exports = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL || 'https://www.avtradersagriclinic.com',
  siteUrl: 'https://www.avtradersagriclinic.com',
  phone: '+919886371630',
  version: '1.0.0',
  versionCode: 1, // increase by 1 for every new APK
  farmer: { name: 'AV Traders', slug: 'avtraders-farmer', id: 'com.avtradersagriclinic.farmer', background: '#fffef8' },
  admin: { name: 'AV Admin', slug: 'avtraders-admin', id: 'com.avtradersagriclinic.admin', background: '#1f4129' },
};
