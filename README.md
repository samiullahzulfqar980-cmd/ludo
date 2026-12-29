# ludo

## Firebase

The Firebase initialization snippet (Firebase JS SDK 13.5.1, app + Analytics)
is in `index.html`, pasted at the bottom of the `<body>` tag — before any
Firebase services are used — as shown in the Firebase console setup steps.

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
