# City Boys (CB Edits)

City Boys 1 with the main page of City Boys 3. The main page, the street, About and Who We Are are new;
the Work page is City Boys 3's "Selected work" on a brick wall; the last page is City Boys 3's.
No build step: plain HTML, CSS and JavaScript.

| What | Where |
| --- | --- |
| Look of the new parts (colours day/night, fonts, header, About, Who We Are) | `assets/css/city.css` |
| Main page and last page: the skyline and the flight in and out | `assets/js/main-page.js`, `assets/js/cairo-skyline.js` |
| The buildings on both sides of About / Who We Are | `CONFIG` in `assets/js/street.js` |
| The campaigns on the Work page: names, photos, tags, credits, films | the admin page, `/admin/` (it writes `assets/js/campaigns.js`) |
| Look of the Work page, and its brick wall | `assets/css/work.css`, `assets/js/work-wall.js` |
| Header: Cairo time, links, night switch | `assets/js/header.js`, `assets/js/theme.js` |

## Structure

```
index.html              the whole page (all sections and text)
assets/css/style.css    styles
assets/js/              page scripts (ES modules)
  main.js               smooth scroll (Lenis) + page setup
  campaigns.js          Work page: the list of campaigns (written by the admin page)
  work.js               Work page: the strip, the counter and arrows, settling on a campaign
  film.js               the film in an opened campaign: plays by itself, with controls
  work-wall.js          Work page: draws the brick wall
  contact.js            last page: "Hit up the boys" form (opens Gmail with the message written)
  about.js              About and Who We Are
  campaign.js           a campaign, opened: full screen, words left, photos right (look: assets/css/campaign.css)
  gsap.js scroll-trigger.js ticker.js emitter.js   animation libraries
admin/                  the admin page: add, change, order and delete campaigns
tools/film.py           makes the web copies of a film sent by the admin page (run by .github/workflows/film.yml)
assets/fonts/           ZT Nature (all text) and Space Mono (labels): the brand book's fonts
assets/images/          logo, icons and project photos (1.jpg … 20.jpg)
```

## Editing

- **Text** (about, team list, footer): edit `index.html`.
- **Campaigns**: open `/admin/` on the site and log in with a GitHub key (fine-grained token, only this repository, Contents: read and write).
  Publishing there makes a commit on `main` that starts with the name you logged in with. Give every person a key of their own.
  Make one at https://github.com/settings/personal-access-tokens/new (from the account that owns this repository). You can also edit `assets/js/campaigns.js` by hand; keep the list plain JSON.
- **A campaign's films**: add as many as you like on the admin page. They go to a `film/…` branch, where a GitHub Action makes the web copies, puts them on
  `main` and deletes the branch.
- **A campaign without a photo** is only in the admin page; visitors don't see it (`assets/js/shown.js`).
- **Photos**: replace files in `assets/images/` (keep the same names, or update the paths in `assets/js/campaigns.js`).
- **Campaign photos** (`assets/images/campaigns/`) have their width and height in their name and a lighter copy for phones beside them (`…-1333x2000.webp` and `…-1333x2000-s.webp`). The admin page makes both; the rules are in `assets/js/photo.js`. A photo with any other name works too, but comes a little later.
- **Colors / fonts**: `assets/css/style.css`. The hero skyline builds its palette from the `--color-*`
  variables there (sky = `--color-primary`, buildings = `--color-building`), so it follows the
  contrast toggle.
- **Work page**: the page ends there; sideways goes through the campaigns. The last page comes with Contact (`assets/js/main-page.js`). How far and how fast: the `CONFIG` object at the top of `assets/js/work.js`.
  Brick size: `CONFIG` in `assets/js/work-wall.js`; brick colours for day and night: the top of `assets/css/work.css`.
- **Before publishing**: run `python3 tools/stamp.py`, so browsers fetch the new scripts and styles.
- **Last page** (text, email, socials): the `.ct` section near the end of `index.html`; the form's address is in `assets/js/contact.js`.
- The JavaScript files are the original minified build output, so they're harder to edit by hand.

## Running locally

Scripts are ES modules, so open the site through a local server rather than double-clicking the file:

```
python3 -m http.server 8000
```

then visit http://localhost:8000.

## Hosting

Works on GitHub Pages (Settings → Pages → deploy from `main`, root folder), Vercel, Netlify, etc.
All paths are relative, so it also works from a sub-path like `username.github.io/CityBoys/`.

When you move to a new domain, update the `canonical`, `og:url` and `og:image` tags at the top of
`index.html` (they now point to https://omarashraf-z.github.io/CB-Edits/).

The site is published from `main`: a merge goes live after about a minute.

## Security

- `index.html` and `admin/index.html` say what they may load and run (Content-Security-Policy): only this site's own files. Before using
  files from another address (Cloudflare, a font, a visitor counter), add that address there, or browsers refuse it.
- `node tools/security-test.js` tries the attacks and uses the site the normal way; run it after a change to any of this.
- Give every person their own admin passkey, only for this repository, with an end date. Delete it on GitHub when someone leaves.
- Protect `main` against deleting and force pushing (GitHub: Settings, Rules), so every change can always be undone.

## Notes

- `tools/room/` and `assets/images/crew/` belong to the old Gigs room (still live in CB4); nothing on this site uses them.

- ZT Nature is the brand's font: check its licence allows hosting it on the site.

- The "Who We Are" items reference a star mask image at `assets/css/images/asset-star.svg`, which was
  also missing on the original site; it's left that way so the look matches.
