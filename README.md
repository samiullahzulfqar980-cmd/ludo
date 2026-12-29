# ludo

## Firebase

The Firebase initialization snippet (Firebase JS SDK 13.5.1, app + Analytics)
is in `index.html`, pasted at the bottom of the `<body>` tag — before any
Firebase services are used — as shown in the Firebase console setup steps.


Firebase project ID: `portfolio-7abbc` (also pinned as the default
project in `.firebaserc` for Firebase CLI commands).

No other Firebase services (Auth, Firestore, Storage, …) are used yet. When
you add one, import it at the top of that same `<script type="module">` block
in `index.html` (so it runs after `initializeApp`) and pass it the existing
`app`, e.g.:

```html
<script type="module">
  import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
  import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-analytics.js";
  // ... your other Firebase service imports go here ...

  const app = initializeApp(firebaseConfig);
  const analytics = getAnalytics(app);
  // ... use services with `app` below this point ...
</script>
```

## Deployment (Vercel)

This branch is NOT the production site for that domain: production on
https://sami-chesscom.vercel.app/ (Vercel project `sami-chess.com`, linked
to this repo) is the chess site, restored after the Ludo placeholder was
temporarily promoted there. Pushes to this branch only create preview
deployments on that project — do not promote them to production.

That project builds with `npm install` + `npm run build` and serves
`dist/`, so `package.json`/`build.mjs` provide a dependency-free build
that copies `index.html` (Firebase snippet included) into `dist/`.

## Firebase Hosting

Project ID: `portfolio-7abbc` (`.firebaserc` default). Hosting is configured
in `firebase.json` to serve the built site from `dist/`.

`firebase-tools` is installed as a devDependency (v16), so no global install
is required in this repo:

```bash
npm install            # installs firebase-tools locally
npm run build          # copies index.html -> dist/
npm run serve          # local Firebase Hosting emulator on http://127.0.0.1:5000
```

### Project initialization (`firebase init` status)

`firebase init` (Hosting) has already been applied to this repo root — its
output files are committed, so re-running the interactive wizard is not
needed:

| `firebase init` prompt | This repo |
| --- | --- |
| Project | `portfolio-7abbc` (`.firebaserc` default) |
| Public directory | `dist` (`firebase.json` → `hosting.public`; produced by `npm run build`) |
| Single-page app rewrite | No (static page, `cleanUrls: true`) |
| Emulators | Hosting on `127.0.0.1:5000` (`firebase.json` → `emulators.hosting`) |
| GitHub Actions deploy | Not set up (optional) |

The one interactive part that cannot be done here is the Google sign-in:
run `firebase login` in a terminal on your own machine (it opens your
browser). No credentials are stored in this repo or this environment.

To deploy (requires your own Firebase login — not done in CI/sandbox):

```bash
npm install -g firebase-tools   # optional global install, as in the Firebase console steps
firebase login
npm run deploy:hosting          # = npm run build && firebase deploy --only hosting
```

> ⚠️ `firebase deploy --only hosting` replaces the current content of the
> project's default Hosting site (`portfolio-7abbc.web.app`). Make sure that
> is the site you intend to publish before deploying.

### Custom domain `sami.com` (DNS)

Firebase Hosting custom-domain verification for `sami.com` fails ACME
HTTP challenges with `403 Forbidden` while the domain points at
Cloudflare proxy IPs. In the DNS provider (Cloudflare) for `sami.com`:

Add:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | `199.36.158.100` (must be DNS-only / proxy OFF) |
| TXT | `@` | `hosting-site=portfolio-7abbc` |

Remove:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | `104.26.10.8`, `104.26.11.8`, `172.67.73.104` |
| AAAA | `@` | `2606:4700:20::681a:a08`, `2606:4700:20::681a:b08`, `2606:4700:20::ac43:4968` |

After DNS propagation, Firebase Console → Hosting → `sami.com` verifies
and provisions the certificate automatically. Custom domains are attached
in the Firebase Console/API, not in `firebase.json`.
