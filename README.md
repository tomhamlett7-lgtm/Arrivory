# Passport Diary

A photo diary web app. It asks for a photo when you reach a new country, then plays your year back on 31 December.

## See it live

1. In this repository, open **Settings**, scroll to **Danger Zone** and change the visibility to public. GitHub Pages needs a public repository on the free plan.
2. Open **Settings**, then **Pages**. Under **Branch**, choose `main` and `/ (root)`, then press **Save**.
3. Wait a minute or two, then open <https://tomhamlett7-lgtm.github.io/Passport-Diary/>.

On an iPhone, open that link in Safari and choose Share, then Add to Home Screen.

## How it works

- `logic.js`: when to ask for a photo, how years are grouped, and working out the country
- `app.js`: the screens and saving
- `pictures.js`: the sample trips and the year poster
- `borders.json`: country borders from Natural Earth (public domain), rebuilt with `tools/build-borders.mjs`

Your location is checked on your device and never sent anywhere. Photos are saved only in your browser and are never added to this repository.

## Known limits

- A web app can only check your country while it is open. It can't send a prompt when you land.
- Clearing browser data deletes the photos. Safari can also clear them after a week without a visit, unless the app is on the Home Screen.
- The border map is simplified, so it can be wrong within a few kilometres of a land border.

Run the tests with `npm test` (needs Node 22 or later).
