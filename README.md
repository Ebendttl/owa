# Ówà

**[Ride it: owa-2026.vercel.app](https://owa-2026.vercel.app)**

**The opposite of 404.** A personal archive of 2026 you can ride through, one lost version at a time.

I went back to visit what I shipped this year. Of 270 addresses, 236 were gone. The code was still in Git, so I rebuilt old versions from their own commits and set them along a road in Lagos. You ride a danfo through the year. When you reach a stop, you shout “Ówà!” and the dead page comes back.

*Ó wà* means “it exists” in Yoruba. It is also what passengers shout when the bus reaches their stop.

![A yellow danfo in front of giant letters that say Ówà](public/share.jpg)

## What the road is made of

Nothing on it is decoration.

| On the road | In the record |
| --- | --- |
| A street light | On if I made a public contribution that day, off if I did not |
| The sky | Brightness follows how much I made around that week |
| A billboard | One old version, which changes from its 404 to its real picture as you arrive |
| A sign in the water | One dead or locked address, at the date it was created |
| A green road sign | A month, with its contribution count |

## How a version comes back

1. `scripts/collect.mjs` asks GitHub for every deployment of 2026 and visits each address.
2. `scripts/rebuild.mjs` copies the code out at one commit, starts it, opens it in Chromium and takes its picture. A failure is written down too.
3. `scripts/archive.mjs` joins the record, the pictures and the captions in `data/stops.json` into `public/data/archive.json`, the only file the site reads.
4. `scripts/playable.sh` copies the old versions that need no server into the site, so you can use them.

Secrets are never used. Apps that expect a database get stand-in settings, so parts that need real data stay empty. Some projects were rebuilt with packages from their own lockfile and some with newer ones already on my computer. Pictures marked “saved” were taken during the year and are not rebuilds.

## Run it

```bash
npm install
npm run dev      # http://127.0.0.1:4310
npm test
```

The site works with no keys. The conductor answers from the archive in your browser. With `GEMINI_API_KEY` set on the server, `api/conductor.js` answers with Gemini from the same facts and can send the bus to a stop.

- `scripts/compare.mjs` shows Gemini two versions of a product without the commit message and records what it noticed in `data/seen.json`.
- `snowflake/load.mjs` loads the record into Snowflake over its SQL REST API and runs `snowflake/02_patterns.sql`, where `MATCH_RECOGNIZE` finds power cuts, comebacks and runs of unseen work. The results are kept in `data/patterns.json`, so the site needs no live connection.

The picture and visitor checks in `scripts/*.cjs` use Playwright, which is not in `package.json`. They look for it where I keep it, so change the path at the top to run them.

## Without 3D

If your device asks for less motion, or cannot run WebGL 2, you get the same archive as a page. Add `?flat` to the address to see it. Everything works with a keyboard.

## Credits

Built with [Three.js](https://threejs.org), [GSAP](https://gsap.com) and [Vite](https://vite.dev). The people seen through the bus windows are fictional. Their photographs were generated with AI, cut out with `scripts/cutout.cjs`, and made to breathe, blink and wave by the shader in `src/photo-people.js`. Typeface: [Archivo](https://github.com/Omnibus-Type/Archivo), SIL Open Font License. TrackR began in 2024 as shared work with Micheal. Map pictures inside TrackR are © OpenStreetMap contributors. MIT licence.
