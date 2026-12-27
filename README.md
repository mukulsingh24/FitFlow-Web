# FitFlow Web

[Open FitFlow](https://fitflow9.vercel.app) · [API readiness](https://fitflow-api-v2.vercel.app/ready)

The responsive web companion to FitFlow 2.1 uses the mobile app’s logo, training image, Manrope typeface, exercise list and food catalog. Visitors can try a sample journal without signing in. The sample lives in memory and is discarded when they reload or sign in.

## Using your account

Sign in with the same email and password or Google identity as on your phone. Accounts from the earlier standalone website used a different Firebase project and are separate.

- **Home** shows calorie, protein and water rings, weekly training, recent activity and weight trends. Use the sliders to edit nutrition and training goals.
- **Train** logs exercises with sets, reps and load, and shows past sessions.
- **Meals** supports catalog search, custom foods, serving sizes, planned meals and removing meals. Only eaten meals count toward daily totals.
- **Progress** shows this month’s workouts, sets, reps, training volume and weight history.

The website requires connectivity to save changes. It reloads when the tab becomes visible, when connectivity returns, on manual refresh and every 90 seconds while visible. On the phone, refresh or reopen the app to pick up changes. Device reminders, progress photos and the on-device coach stay in the app.

## Architecture

- Next.js App Router and React with TypeScript in `frontend`.
- Firebase Auth project `fitflow-app-1f4bd` and its registered FitFlow Web client.
- The same-origin `/api` handler forwards a limited set of routes and the user's Firebase ID token to the existing [FitFlow FastAPI service](https://fitflow-api-v2.vercel.app). The server source lives in the mobile FitFlow repository under `server`. The old Express folder here is excluded from deployment.
- FastAPI owns the connection to Neon project `wild-violet-88489535`, branch `main`. Database credentials and service-account keys do not belong in this website.
- `GET /me` initializes profiles. `POST /v2/sync` exchanges meal and goal records, including microsecond revisions and deletion markers. Workouts, water, weight and notifications use their existing API endpoints. Health timestamps without a timezone are interpreted as UTC before grouping by local date.

## Local development

Use Node.js 24 and npm. Set `NEXT_PUBLIC_FITFLOW_KEY` in `frontend/.env.local` to the public Firebase web app API key. The Firebase app ID is `1:843672616688:web:badb4447e60e3f9ff94c35`. Existing signed-in sessions access real account data. Use demo mode for UI development.

```sh
cd frontend
npm ci
npm run dev
```

Without the web key, only the demo is available. Run `npm test`, `npm run lint` and `npm run build` from `frontend`. See the [food data credits](frontend/public/NOTICE.txt) and [font license](frontend/public/OFL.txt).

## Deployment

The Vercel project is `fit-flow-web`, with root directory `frontend` and the Next.js preset. From the repository root, use `vercel link --project fit-flow-web` and `vercel deploy --prod`. Set the public Firebase web key in Vercel for each environment. Authorize new production domains in Firebase Authentication before using Google sign-in there. The API is an independent Vercel project called `fitflow-api-v2` in Sydney.
