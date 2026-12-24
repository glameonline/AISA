# ContentFellow studio site

Static site (HTML, CSS, JavaScript) imported unchanged from
https://contentfellow-studio-mr26.skippingblimp64.chatgpt.site/

## Run locally

    python3 -m http.server 8000

Then open http://localhost:8000. There is no build step and nothing to install.

## Files

- `index.html`, `brands.html`, `creators.html`, `search.html`, `services.html`, `about.html`, `contact.html`: the pages
- `style.css`: layout, colours, responsive rules and CSS animations
- `app.js`: menu, camera timer, 18-second player and contact form
- `hero.webp`, `shots.webp` (sprite of three photos), `search-demo.gif`, `ContentFellow-logo-transparent-final.png`

## Import notes

- One change: the bot-check script that the original host's CDN adds to each page was removed. It is not part of the site.
- `search-demo.gif` is a flat recording. Its editable source is not publicly available.
- Fonts are system fonts (Arial, Courier New), so there are no font files.
- The contact form has no backend. It opens a prepared email in the visitor's email app.
- The original has no sitemap.xml, robots.txt, 404 page or privacy page, so neither does this copy.
