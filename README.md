# Arrivory

A travel photo diary web app. Landing in a new country starts a 16-hour window to take a photo, and the window opens again at the same time each day of the trip. One tap takes the back photo and then a selfie. Each trip gets its own recap to share, such as Spain 2027, and at the end of the year you pick a photo for each country, choose a format and share it to Instagram. The World tab shows how much of the world you've visited, on a map and as a library of stamps. "Beat my score" makes a Story card from your country count, and links ending `#score` or `#beat-14` open the country picker for friends. Every country has a stamp with its own outline, every region you tick adds another, and finishing a country turns its stamp gold. Each country also has its own completion and map, based on the regions you've explored there.

## See it live

<https://arrivory.pages.dev/>. Cloudflare Pages puts every push to `main` live there. The first address, on GitHub Pages, still works: it sends new visitors on and helps existing ones move their photos.

On an iPhone, open the link in Safari and choose Share, then Add to Home Screen.

## How it works

- `logic.js`: the photo window, trips, year-end formats, world completion and working out the country
- `app.js`: the screens
- `store.js`: saving trips and photos
- `backup.js`: backup files, and restoring them
- `stickers.js`: stickers for posts
- `fonts/`: fonts for posts, with their licences
- `uploads.js`: extra photos from the library, and finding when they were taken
- `book.js`: travel books, as A5 pages and a PDF for printing
- `account.js`: signing in with a code sent by email. Switched off with `OPEN` until emails can be sent
- `pictures.js`: the Instagram formats and the score card
- `map.js`: the world map
- `stamps.js`: the passport-style stamps
- `borders.json`: country borders from Natural Earth (public domain), rebuilt with `tools/build-borders.mjs`

Your location is checked on your device and never sent anywhere. Photos are saved only in your browser and are never added to this repository.

## Known limits

- A web app can only check your country while it is open. It can't send a prompt when you land, so it counts landing from when you first open it there. You can correct the time.
- iPhone browsers only run one camera at a time, so the selfie is taken about two seconds after the back photo.
- A web app can't post to Instagram by itself. It opens the phone's share menu with the pictures ready.
- There is no sign-in yet. Trips and photos stay on one device. Settings can make a backup file and restore it on another.
- Clearing browser data deletes the photos. Safari can also clear them after a week without a visit, unless the app is on the Home Screen.
- The border map is simplified, so it can be wrong within a few kilometres of a land border.

Run the tests with `npm test` (needs Node 22 or later).

## Region data

`regions.json` lists the regions of each country, `region-headings.json` sorts the UK's under headings, and `region-shapes.json` holds their outlines, both made from [Natural Earth](https://www.naturalearthdata.com) data (public domain). To change how areas are grouped or named, edit `tools/region-groups.mjs` and run `tools/build-regions.mjs`. Ticks are saved by name, so renaming a region loses them. `city-regions.json` moves ticks over from the short-lived version that used cities.

## Releasing

Change `VERSION` in `app.js` and the same value in `version.json`. Phones with the app open then update themselves the next time it's opened.
