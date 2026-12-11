# marwin-ritschel.de

Personal portfolio of Marwin Ritschel: designer, 3D artist and frontend developer. Live at [marwin-ritschel.de](https://marwin-ritschel.de).

The site is a one-page portfolio (start, about, projects, contact) plus two legal pages. It is written in plain PHP, CSS and vanilla JavaScript, with no build step, framework or package manager. The site content is in German.

## How this was built

The design, content, 3D work and most of the code are my own: roughly 80% of the codebase. I used [Claude Code](https://claude.com/claude-code) as an assistant for the rest, mainly:

- **The interactive low-poly edges** (`public/javascript/magneticEdges.js`): written entirely by Claude Code. I came up with the concept and directed it: what the edges should look like and how they react, then tested and iterated on the result.
- **The contact form hardening** in `mailer.php` (honeypot, signed timestamp, rate limit, validation), developed with Claude Code, plus reviews of accessibility and security.
- **Documentation:** the internal developer notes and parts of this README.

I decide what gets built, test it in the browsers, and review and adjust the code before it is deployed.

## Features

- **One page, real URLs:** the sections have their own paths (`/ueber-mich`, `/projekte`, `/kontakt`) that scroll to the section without a reload.
- **Mouse-reactive edges:** the jagged section edges are generated anew on every page load, and their corners react to the cursor. Only fine pointers without reduced motion get this; everyone else sees static SVGs.
- **Project popups:** each project tile opens a native `<dialog>` with a description, work steps, tools and a slider of images and videos. The content comes from `popup_information.json`.
- **Contact form:** sent with `fetch` and PHPMailer over SMTP, with spam protection (honeypot, signed form timestamp, minimum fill time) and a per-IP rate limit. It works without JavaScript too.
- **Accessible by default:** keyboard focus styles, labelled form fields, a focus-trapping dialog, `prefers-reduced-motion` respected by every animation.
- **Self-hosted:** fonts, scripts and images are served from the site itself, with a strict Content Security Policy.

## Running it locally

You need PHP (8.1 or newer). Then, from this folder:

```
php -S localhost:8000 -t public tools/dev-router.php
```

and open <http://localhost:8000>.

`public/` is the web root: it holds exactly the files that go on the server. `tools/dev-router.php` imitates the rewrite rules from `.htaccess` (extensionless URLs, section URLs, 404s), which PHP's built-in server ignores. It does nothing on a real server.

The contact form needs an SMTP password and fails locally unless you provide one (see below). Everything else works without it.

## Contact form setup

`public/mailer.php` reads its secrets from a `config.php` that lives **one level above the web root**, so it is never served (locally that is this folder, next to `public/`; `.gitignore` keeps it out of git):

```php
<?php
return [
  'smtp_password' => '...',
  'form_key' => '...', // random, at least 32 characters, e.g. bin2hex(random_bytes(32))
  'contact_address' => 'you@example.com', // SMTP login, sender and recipient
];
```

`form_key` signs the form timestamp and keys the hashed IPs of the rate limit. It is separate from the SMTP password on purpose: the signature is public, so a shared key would let anyone guess the password offline. The signature expires after 24 hours, and the rate limit locks its file during a request, so parallel requests can't exceed it (cleanup of old files skips locked files).

Without this file, the form reports an error and logs `Kontaktformular: config.php fehlt`. Never put credentials inside the web root.

## Project structure

| Path | Purpose |
|---|---|
| `public/` | The website (web root) |
| `public/index.php` | The one-page site and the project popup |
| `public/impressum.php`, `datenschutz.php`, `sent.php`, `404.php` | Legal pages, the confirmation page and the 404 page |
| `public/includes/` | Shared `head`, `header` and `footer`, and the contact form messages |
| `public/mailer.php` | Contact form handler |
| `public/popup_information.json` | Data for the project popups |
| `public/css/` | `style.css` (tokens, layout, components, responsive rules), plus the splitter and legal page styles |
| `public/javascript/` | One small script per feature; `vendor/` holds the GSAP core |
| `public/images/` | Web-ready images: `icons/`, `edges/` (low-poly edges), `logos/` (tool logos), `splitter/`, `projects/<project>/` |
| `public/videos/`, `public/fonts/`, `public/dokumente/`, `public/code/` | Videos, self-hosted fonts, the CV download, and code examples shown in the popups |
| `public/PHPMailer/` | Vendored PHPMailer, unmodified |
| `public/.htaccess` | Rewrites, caching, compression and security headers (Apache) |
| `public/robots.txt`, `public/sitemap.xml` | Search engine files |
| `tools/dev-router.php` | Router for local preview only |

Every page sets a few variables (`$page_title`, `$page_path`, `$page_description`, …) and includes the shared parts. All CSS, JS and JSON URLs go through `asset()`, which adds the file's modification time as a version, so the server can cache them for a year.

## Deployment

The contents of `public/` are uploaded as they are to the web root of an Apache host (Strato). Nothing outside `public/` goes to the server; `.htaccess` also denies direct requests to development files as a safeguard. HTTPS redirection is set in the hosting panel, not in `.htaccess`.

## Adding a project

1. Add an entry to `public/popup_information.json`.
2. Add a matching `<button class="projectTile" data-project="N">` in the projects section of `public/index.php`. `N` is the zero-based index of the entry in the JSON. Copy an existing tile for the inner structure (image, then category tag, title, subtitle and "Ansehen" cue).
3. Put images (`.webp`) under `public/images/projects/<project>/` and videos (`.webm`) in `public/videos/`.

## Branches

`main` is the deployed version, including the mouse-reactive edges. The unmerged experiment with extra decorations (side and corner pieces, a redesigned About card) is not part of this repository.

## License

No license has been chosen. The code, texts, images and project material are the property of Marwin Ritschel. `PHPMailer` and GSAP keep their own licenses.
