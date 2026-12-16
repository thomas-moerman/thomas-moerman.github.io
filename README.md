# t/m · Thomas Moerman

My personal site: what I offer, notes and a bit about me.

**Live at [thomas-moerman.github.io](https://thomas-moerman.github.io)**

## Writing a note

Add a Markdown file to `_posts/`, named with the date and a short title:

```
_posts/2026-11-10-burgundy-became-blue.md
```

Start the file with a title of seven words or fewer, and a line for the search results if you like. Then write:

```markdown
---
title: Burgundy became blue
description: One sentence that says what the note is about.
---

Your note goes here.
```

For a picture, put its size in the tag, so the text doesn't jump while it loads:

```html
<img src="/assets/notes/crane.png" width="1200" height="800" loading="lazy" alt="What you see in the picture">
```

Without a `description`, the first paragraph is used. Push it, and the note shows up under **Notes** on the site. The first note also adds **Notes** to the menu.

## Contact details and facts

Email, booking link, company line, LinkedIn and GitHub live in `_config.yml`.

## How it's built

- [Jekyll](https://jekyllrb.com), built by GitHub Pages itself. No build step, no plugins.
- The home page is one line that runs from the headline to the booking button and turns into each idea along the way. It is plain HTML, CSS and inline SVG. No JavaScript.
- Colours: Egyptian blue `#1034A6`, ink `#0B1746`, stone `#BBCCDB`, mist `#DCE5EC`, shell `#F3F7FA`, and scarlet `#D9230D` for booking. Alumni Sans for headings, Sofia Sans for text.
- Fonts are self-hosted under the SIL Open Font License, see assets/fonts/OFL.txt.
- `assets/share.png` is the picture people see when they share a link. The page for a wrong address is `404.html`.
- All styles are in `assets/css/style.css`; page layouts are in `_layouts/`, shared pieces in `_includes/`.

To preview locally without installing Ruby:

```sh
podman run --rm -p 4000:4000 -v "$PWD":/srv/jekyll:Z docker.io/jekyll/jekyll:4.2.2 jekyll serve
```

Then open http://localhost:4000.
