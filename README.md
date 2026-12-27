# FitFlow Web

[Open FitFlow](https://fitflow9.vercel.app) · [API readiness](https://fitflow-api-v2.vercel.app/ready)

The public homepage explains workouts, nutrition, hydration and progress tracking. It uses the FitFlow 2.1 logo, training image, Manrope typeface and colors. The journal loads only after Firebase confirms a signed-in account. A new account starts with empty logs and editable default targets.

## Using your account

Sign in with the same email and password or Google identity as on your phone. Accounts from the earlier standalone website used a different Firebase project and are separate.

- **Home** shows calorie, protein and water rings, weekly training, recent activity and weight trends. Choose **Edit goals** to update your targets.
- **Train** logs exercises with sets, reps and load, and shows past sessions.
- **Meals** supports catalog search, custom foods, serving sizes, planned meals and removing meals. Only eaten meals count toward daily totals.
- **Progress** shows this month’s workouts, sets, reps, training volume and weight history.
- **[Flow coach](https://fitflow9.vercel.app/#coach)** logs entries from chat, answers questions about today’s totals and looks up nutrition in the FitFlow food catalog.
- **Profile** shows your account and goals, with shortcuts to weight logging, activity, notifications and sign-out. Open it from the navigation bar or use `/#profile`. If you’re signed out, FitFlow asks you to sign in first.

Choose **Install on Android** on the public homepage or at the top of any journal page. On your phone, select **fitflow.apk** in the linked Google Drive folder, download it and open the file to install.

The website requires connectivity to save changes. It reloads when the tab becomes visible, when connectivity returns, on manual refresh and every 90 seconds while visible. On the phone, refresh or reopen the app to pick up changes. Water reminders, progress photos and guided exercise lessons stay in the mobile app.

## Using Flow coach

Sign in and open **Coach**. Send one type of entry at a time. You can group several foods in one meal or several exercises in one workout.

- “I had 2 rotis and 100 g paneer for lunch”
- “I drank 500 ml water”
- “I did 3 sets of 8 bench press at 40 kg”
- “I weigh 72.5 kg”
- “How much protein is left?”

The coach saves clear entries immediately. It asks for missing details or offers a preview when it needs you to check a serving or an estimate. Select **Undo** on a receipt or type “undo” to remove the latest entry saved in this chat. You can specify yesterday for meals and workouts. Water and weight use the time of saving.

The coach understands a focused set of fitness phrases in English, with some Hindi words and food aliases. It uses the browser’s local food and exercise lists. Use the manual forms for unsupported items. The last 100 messages stay in memory until you clear the chat, reload or sign out. Only saved entries sync to the app. Clearing the chat keeps those entries.

## Architecture

- Next.js App Router and React with TypeScript in `frontend`.
- Firebase Auth project `fitflow-app-1f4bd` and its registered FitFlow Web client.
- The same-origin `/api` handler forwards a limited set of routes and the user's Firebase ID token to the existing [FitFlow FastAPI service](https://fitflow-api-v2.vercel.app). The server source lives in the mobile FitFlow repository under `server`. The old Express folder here is excluded from deployment.
- FastAPI owns the connection to Neon project `wild-violet-88489535`, branch `main`. Database credentials and service-account keys do not belong in this website.
- `GET /me` initializes profiles. `POST /v2/sync` exchanges meal and goal records, including microsecond revisions and deletion markers. Workouts, water, weight and notifications use their existing API endpoints. Health timestamps without a timezone are interpreted as UTC before grouping by local date.
- `frontend/lib/coach.ts` interprets messages in the browser. Chat and manual forms share the same authenticated save path. Meals in a single message sync together, each with its own key and revision. Undo uses those meal keys or the specific water, weight or workout ID returned by the API.

## Local development

Use Node.js 24 and npm. Set `NEXT_PUBLIC_FITFLOW_KEY` in `frontend/.env.local` to the public Firebase web app API key. The Firebase app ID is `1:843672616688:web:badb4447e60e3f9ff94c35`. Signed-in sessions access real account data.

```sh
cd frontend
npm ci
npm run dev
```

Without the web key, only the public homepage is available. Run `npm test`, `npm run lint` and `npm run build` from `frontend`. See the [food data credits](frontend/public/NOTICE.txt) and [font license](frontend/public/OFL.txt).

## Deployment

The Vercel project is `fit-flow-web`, with root directory `frontend` and the Next.js preset. From the repository root, use `vercel link --project fit-flow-web` and `vercel deploy --prod`. Set the public Firebase web key in Vercel for each environment. Authorize new production domains in Firebase Authentication before using Google sign-in there. The API is an independent Vercel project called `fitflow-api-v2` in Sydney.
