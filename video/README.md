# Demo video

A 45-second demo rendered from `index.html`, where every frame is a function of time. The product scenes use real screenshots of the running app.

```sh
npm run dev                                   # app on localhost:3000
node video/scripts/capture.mjs                # plays the flow with two participants, saves video/captures/
node video/scripts/render.mjs --stills 2,15   # optional: review single frames in video/out/
node video/scripts/render.mjs --url <app-url> # video/out/skill-relay-demo.mp4, 1920x1080, 30 fps
```

Needs `ffmpeg` and Playwright's Chromium (`npx playwright install chromium`). Each capture run creates two anonymous users and one post in the database.
