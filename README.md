# City Boys (merged)

City Boys 1 with the main page of City Boys 3. The main page, the street, About and Who We Are are new;
Gigs, the room and the "Let's Work" shopfront are City Boys 1, in the main page's off-white.
No build step: plain HTML, CSS and JavaScript.

| What | Where |
| --- | --- |
| Look of the new parts (colours day/night, fonts, header, About, Who We Are) | `assets/css/city.css` |
| Main page: the skyline and the flight into it | `assets/js/main-page.js`, `assets/js/cairo-skyline.js` |
| The buildings on both sides of About / Who We Are | `CONFIG` in `assets/js/street.js` |
| Header: Cairo time, links, night switch | `assets/js/header.js`, `assets/js/theme.js` |

## Structure

```
index.html              the whole page (all sections and text)
assets/css/style.css    styles
assets/js/              page scripts (ES modules)
  main.js               smooth scroll (Lenis) + page setup
  gigs-facade.js        Gigs section: the building facade and the big window whose panes swing open
  gigs-room.js          Gigs section: the round 3D gallery room behind that window (canvas)
  gigs-workers.js       Gigs section: the crew at work in the building's windows (character + props per job)
  cairo-facade.js       downtown Cairo window details shared by the Gigs facade and the shopfront's floors
  storefront.js         "Let's Work" section: the studio shopfront at street level; its door opens the contact form
  about.js work.js work-item.js scrollbar.js
  project-detail.js     the Gigs pop-up with extra photos
  contact-form.js       "Let's Work" form (sends through EmailJS)
  gsap.js scroll-trigger.js ticker.js emitter.js   animation libraries
assets/fonts/           Bigger Display, PP Editorial New, PP Fraktion Mono, Syne (room neon sign),
                        Inter Tight Black (hero rooftop letters; SIL Open Font License)
assets/images/          logo, icons and project photos (1.jpg … 20.jpg)
```

## Editing

- **Text** (about, team list, footer): edit `index.html`.
- **Gig projects**: each project is an `<a-work>` element in `index.html` with a `data-project`
  attribute holding its caption, description, main photo and `extraImages` (paths like `assets/images/7.jpg`).
- **Photos**: replace files in `assets/images/` (keep the same names, or update the paths in `index.html`).
- **Colors / fonts**: `assets/css/style.css`. The hero skyline builds its palette from the `--color-*`
  variables there (sky = `--color-primary`, buildings = `--color-building`), so it follows the
  contrast toggle.
- **Gigs crew**: the characters are the crew drawings in `assets/images/crew/` (used as drawn). Which
  job sits in which window is `jobs` in the facade's `CONFIG`; each window's props are in
  `assets/js/gigs-workers.js` (brand palette only, the `--cb-*` colours in `style.css`).
- **Gigs facade** (window columns, floors, lit share, when the panes open, how far the dark reaches as
  it scrolls in from About): the `CONFIG` object at the top of `assets/js/gigs-facade.js`. The big window's size is the `.s__ruler` rule in `style.css`.
- **Gigs room** (room size, print size, which wall slices hold prints, when the turn starts and ends,
  how long it pauses at each print): the `CONFIG` object at the top of `assets/js/gigs-room.js`.
  The furniture is built slice by slice in `buildScene()` in the same file. The prints are the
  `<a-work>` projects in `index.html`, in order; clicking the lit one opens that project.
- **"Let's Work" shopfront** (sign, neon text, email plate, door): the `.sf` markup near the end of
  `index.html` and the `.sf` rules at the end of `style.css`. The upper-floor windows and the door's
  timing are in the `CONFIG` object at the top of `assets/js/storefront.js`.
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
`index.html` (they still point to the old cityboyys.com address).

## Notes

- The fonts are commercial (Pangram Pangram), except Syne, which is free (SIL Open Font License). Check the license allows hosting them before going live.
- The contact form sends through EmailJS using the original account's service/template IDs in
  `assets/js/contact-form.js`. If you don't have access to that EmailJS account, swap in your own IDs.
- The "Who We Are" items reference a star mask image at `assets/css/images/asset-star.svg`, which was
  also missing on the original site; it's left that way so the look matches.
