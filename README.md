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
