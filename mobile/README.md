# AV Traders mobile apps

One project, two Android apps:

| App | Name on the phone | Who uses it | What it does |
| --- | --- | --- | --- |
| `farmer` | AV Traders | Farmers | WhatsApp-code login, chat with photos and voice messages, bought ebooks saved for offline reading, announcements |
| `admin` | AV Admin | Clinic team | Email, password and code login, chats with photos and voice messages, quotations and tracking, farmers (everyone who logged in), payments, ebooks (prices, PDFs, buyers), dealers, analytics |

Both use the website's backend. Names, the server address, phone number and version are in `app-settings.js`.

## Commands

Run `npm install` once in this folder, then:

- `npm run farmer` / `npm run admin`: open the app for development
- `npm test`: test the message, date and form checks
- `npm run apk:farmer` / `npm run apk:admin`: make a signed APK in `mobile/apk`

Building needs Java 17 and the Android SDK. The right Node version is installed inside this folder.
Before each new APK, increase `versionCode` in `app-settings.js`.

To build a test APK that talks to a computer: set `EXPO_PUBLIC_API_URL`, for example `http://10.0.2.2:5100` for the emulator.
On a computer with more memory, set `APK_MEMORY=4g`.

## The signing key

The first build makes `mobile/secrets`. **Keep a safe copy of that folder and never share it.**
Phones only accept an update signed with the same key. It is not saved in git.

## Notifications

They stay off until Firebase is set up:

1. Create a Firebase project and add two Android apps: `com.avtradersagriclinic.farmer` and `com.avtradersagriclinic.admin`.
2. Save the downloaded `google-services.json` in this folder.
3. In Firebase, open Project settings, Service accounts, and make a private key. Save it on the server as `backend/secrets/firebase.json`. This file is secret.
4. On the server set `FIREBASE_SERVICE_ACCOUNT_FILE=secrets/firebase.json` in the backend's `.env` and restart it.
5. Build both APKs again.

Notifications never contain the message, a name or a number.

## Ebooks

The farmer app must not sell ebooks or link to the page that sells them: Google Play only allows digital goods
to be sold inside an app through its own billing. Farmers buy on the website and download in the app.
