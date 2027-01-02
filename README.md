# FitFlow Web

[Open FitFlow](https://fitflow9.vercel.app) · [My profile](https://fitflow9.vercel.app/#profile) · [Flow Coach](https://fitflow9.vercel.app/#coach) · [Android APK](https://drive.google.com/drive/folders/19Jai9PS5a2k2IpXUQW5QJllu_g9x4fK3) · [API status](https://fitflow-api-v2.vercel.app/ready)

FitFlow is a fitness journal for workouts, meals, hydration and body weight. Sign in with the same email and password or Google account you use on Android to see your entries on both devices. New accounts start with empty logs and editable goals.

## Find your way around

Use the top navigation on desktop or the bottom tabs on mobile. If you open a link to Profile, Coach, Train, Meals or Progress while signed out, FitFlow prompts you to sign in and then opens that section.

| Section | What you can do |
| --- | --- |
| [Home](https://fitflow9.vercel.app/#home) | Check calorie, protein and water rings, add food or water, start a workout and review recent activity. |
| [Train](https://fitflow9.vercel.app/#train) | Log strength and cardio, or choose a day to review and edit sessions. |
| [Meals](https://fitflow9.vercel.app/#meals) | Search the food catalog, add custom foods and plan meals. Only meals marked as eaten count toward daily totals. |
| [Progress](https://fitflow9.vercel.app/#progress) | Choose a month, search personal records and select a row to open that training day. The body weight chart is on Home. |
| [Coach](https://fitflow9.vercel.app/#coach) | Log entries in plain language, look up nutrition and check today’s totals. |
| [Profile](https://fitflow9.vercel.app/#profile) | View your account, edit nutrition and training goals, log weight, review activity, open notifications or sign out. |

In **Train** and **Meals**, use the arrows to move one day at a time or select **Today** to return to the current date. The [older profile link](https://fitflow9.vercel.app/profile) also opens the Profile tab.

### Training and monthly records

In **Train → Log workout**, search the exercise library and past entries or type a custom name. **Add set** copies the previous reps and load into a new working set. Edit each row independently. Leave kg blank for bodyweight. Use **Edit workout** to correct older sessions, which count as working sets until marked otherwise.

**Log cardio** saves the activity, duration in minutes and optional distance in kilometres. Cardio counts toward training days and stays separate from lifting sets, reps and volume.

Progress starts on the current calendar month and ignores future dates and rest days. The heaviest working set wins, with more reps breaking ties. Bodyweight records use the most reps. Warm-ups remain in training history and never earn a PR. Cardio uses the longest distance, with less time breaking ties. If an activity has no distances in the month, its longest duration wins.

## Install on Android

1. Choose **Install on Android** on the public homepage or in the header of any journal page. You can access the download before signing in.
2. On your phone, choose **Download for Android** to open the [Google Drive folder](https://drive.google.com/drive/folders/19Jai9PS5a2k2IpXUQW5QJllu_g9x4fK3). If you’re on a computer, choose **Copy download link** and send the link to your phone.
3. Select **fitflow.apk**, tap **Download**, then open the file from Downloads and tap **Install**.
4. Sign in with the same FitFlow account you use on the web.

### Keeping devices in sync

Saving requires an internet connection. The website refreshes every 90 seconds while the tab is visible. It also refreshes when you return to the tab, reconnect or press the refresh button. On Android, refresh or reopen the app to pick up changes. Water reminders, progress photos and guided exercise lessons are available in the mobile app.

If your journal looks empty, check which account you used on both devices. Accounts from the earlier standalone website belong to a separate Firebase project.

## Flow Coach

**The web coach runs in your browser and uses no LLM API.** Its [TypeScript parser](frontend/lib/coach.ts) recognizes fitness phrases and uses local food and exercise catalogs. It supports English and some Hindi terms and food aliases. For an unsupported entry, use the corresponding journal form.

| To do this | Try sending |
| --- | --- |
| Log a meal | “I had 2 rotis and 100 g paneer for lunch” |
| Add water | “I drank 500 ml water” |
| Record a workout | “I did 3 sets of 8 bench press at 40 kg” |
| Log body weight | “I weigh 72.5 kg” |
| Check a goal | “How much protein is left?” |
| Look up nutrition | “How many calories in 2 rotis?” |

Send one type of entry at a time. You can group several foods in a meal or several exercises in a workout. Meals and workouts support “yesterday”. Water and weight use the time of saving.

Clear entries save immediately. The coach asks for missing details or shows a preview when a serving or estimate needs confirmation. Choose **Undo** on a receipt to reverse that entry, or type **undo** to reverse the latest saved entry in the chat.

The [chat interface](frontend/app/coach.tsx) keeps up to 100 messages in memory until you clear the chat, reload or sign out. Only structured journal updates go to the FitFlow API. Clearing chat leaves saved entries in your journal.

## Hosting and architecture

| Component | Host | Project or location |
| --- | --- | --- |
| Next.js website and API proxy | Vercel | [fit-flow-web](https://fitflow9.vercel.app) · functions in Sydney (`syd1`) |
| Shared FastAPI backend | Vercel | [fitflow-api-v2](https://fitflow-api-v2.vercel.app/ready) · Sydney (`syd1`) |
| PostgreSQL database | Neon | Project `wild-violet-88489535`, branch `main` |
| Email and Google sign-in | Firebase Authentication | Project `fitflow-app-1f4bd` |
| Android installer | Google Drive | [fitflow.apk folder](https://drive.google.com/drive/folders/19Jai9PS5a2k2IpXUQW5QJllu_g9x4fK3) |
| Website source | GitHub | [mukulsingh24/FitFlow-Web](https://github.com/mukulsingh24/FitFlow-Web) · branch `main` |

The [web client](frontend/lib/client.ts) sends authenticated requests to the same-origin [Next.js API proxy](frontend/app/api/%5B...path%5D/route.ts). The proxy forwards allowed routes and the Firebase ID token to FastAPI. FastAPI verifies the user and connects to Neon. Its source lives under `server/` in the mobile FitFlow repository.

- `GET /me` initializes the profile.
- `POST /v2/sync` exchanges meals and goals using microsecond revisions and deletion markers. Foods logged together in chat sync in one request, each with its own key.
- Workouts, water, weight and notifications use separate endpoints. Undo uses meal keys or the saved workout, water or weight ID. Health timestamps without a timezone are treated as UTC before grouping by local date.
- The [workout adapter](frontend/lib/training.ts) groups consecutive identical sets for the shared workout API. It marks warm-ups in the split and exercise labels, and stores cardio as one unloaded activity with a readable time and distance. Older mobile clients may display separate exercise rows for different loads and one set for a cardio session. The web client combines these rows on load. Edits use `PUT /workouts/{id}`.

The [legacy Express chat controller](backend/controllers/chatController.js) references Groq and defaults to `llama-3.3-70b-versatile`. The [deployment excludes](.vercelignore) the `backend/` directory. You do not need a Groq key to run the website.

## Local development

Use Node.js 24 and npm. From the repository root, install the frontend dependencies.

```sh
cd frontend
npm ci
```

For sign-in, create `frontend/.env.local` with the Firebase web API key for project `fitflow-app-1f4bd` and web app `1:843672616688:web:badb4447e60e3f9ff94c35`.

```dotenv
NEXT_PUBLIC_FITFLOW_KEY=your_firebase_web_api_key
```

Run `npm run dev` from `frontend/` and open [localhost:3000](http://localhost:3000). Without the key, you can still browse the public homepage.

> **Local sessions use the live API.** Signed-in changes affect the account’s real journal. Use a separate test account for development. Keep database credentials and service-account keys out of the frontend.

Run the checks from `frontend/`.

```sh
npm test
npm run lint
npm run build
```

## Deployment

Pushing to `main` on GitHub triggers a production deployment of `fit-flow-web` on Vercel. The project uses the Next.js preset and `frontend/` as its root directory. Set `NEXT_PUBLIC_FITFLOW_KEY` in each Vercel environment and authorize new sign-in domains in Firebase Authentication.

For a manual production deployment, run these commands from the **repository root** with the Vercel CLI.

```sh
vercel link --project fit-flow-web
vercel deploy --prod
```

The FastAPI service and Android APK have separate releases. After a web deployment, check the [live homepage](https://fitflow9.vercel.app), [Profile](https://fitflow9.vercel.app/#profile), **Install on Android** and [API readiness](https://fitflow-api-v2.vercel.app/ready).

## Credits

[Food data credits](frontend/public/NOTICE.txt) · [Manrope font license](frontend/public/OFL.txt)
