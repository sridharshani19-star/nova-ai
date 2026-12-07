# NOVA AI (Firebase + GitHub version)

Web app that installs on your phone (PWA). Login = Firebase Authentication, data = Cloud Firestore, hosting = Firebase Hosting, deployment = GitHub Actions. Your data is stored in Firestore, so updating the app never erases it.

## One-time setup (about 20 minutes, all in the browser)

### 1. Create the Firebase project
1. Open https://console.firebase.google.com and click **Add project**. Name it `nova-ai` (turn Google Analytics off).
2. Left menu **Build → Authentication → Get started → Email/Password → Enable → Save**.
3. **Build → Firestore Database → Create database →** choose a location near you → **Production mode** → Create.
4. **Build → Hosting → Get started**, then click Next/Finish through the screens (do not run the commands it shows).

### 2. Register the web app and copy its settings
1. Project Overview (home icon) → click the **`</>`** web icon → nickname `nova-web` → **Register app** (do NOT tick Firebase Hosting).
2. You will see a block called `firebaseConfig = { apiKey: ..., authDomain: ..., ... }`. Keep this page open.

### 3. Paste those settings into the code (on GitHub)
1. Create a GitHub account if needed. Click **+ → New repository**, name it `nova-ai`, choose **Private**, create it.
2. Unzip this project. On the new repository page click **uploading an existing file**, drag in **everything inside the unzipped folder** (including the `.github` folder and `src`), and click **Commit changes**. (If your computer hides the `.github` folder, turn on "show hidden files" first.)
3. In GitHub open `src/firebaseConfig.ts` → pencil icon (Edit) → replace every `PASTE_…` value with the values from step 2 → **Commit changes**.
   These values are public identifiers, not secrets.

### 4. Give GitHub permission to publish
1. Firebase console → ⚙ **Project settings → Service accounts → Generate new private key** → Generate. A `.json` file downloads.
2. GitHub repository → **Settings → Secrets and variables → Actions → New repository secret**.
   Name: `FIREBASE_SERVICE_ACCOUNT`. Value: open the downloaded file in Notepad, copy **all** the text, paste. Save.
   Never upload that file to the repository.
3. Open https://console.cloud.google.com/iam-admin/iam (same project) → find the account ending `firebase-adminsdk-…` → pencil icon → **Add another role** and add: **Service Usage Consumer**, **Firebase Rules Admin**, **Firebase Hosting Admin** → Save. Without these the publish step fails with a 403 error.

### 5. Publish
1. GitHub → **Actions** tab → "Deploy to Firebase" → **Run workflow** (it also runs on every upload).
2. Wait for the green tick (2–4 minutes). Your app is live at `https://YOUR-PROJECT-ID.web.app` (the project id is shown in Firebase Project settings).
3. Open it, click **Create an account**, and start.

### 6. Install on your phone
Open the link in Chrome (Android) or Safari (iPhone) → menu → **Add to Home Screen**.

## Updating later
Edit or upload files on GitHub → commit → it deploys automatically. Your accounts and data stay.

## Troubleshooting
- Red cross in Actions: open it, read the last red lines and send them to your assistant.
- "Firebase is not configured yet" on the site: step 3 was not saved.
- "Email/Password sign-in is not enabled": redo step 1.2.
- "Missing or insufficient permissions": the Firestore rules did not deploy; re-run the workflow.

## What works in this version (v0.5.0)
One app, one repository, one Firebase project. All modules below are real and use your own data.
- **Account:** email/password, Google sign-in, password reset, sign out, export, delete account.
- **Examinations & syllabus:** many exams, subjects/chapters/topics, priorities, drag-and-drop ordering, duplicate, archive.
- **Study Materials:** PDF, Word (.docx) and TXT text extraction in the browser, headings with page numbers, search, add headings to syllabus.
- **Study Planner, Monthly & Yearly Calendar, Reminders:** one shared task list; Done/Undo, edit, move, delete; spaced revision on day 4/7/14/30; in-app and browser notifications while NOVA is open.
- **Practice Zone, Mock Examinations, Revision Centre:** your own question bank (typed or pasted), timed tests, negative marking, mark for review, scoring, review of answers, topic mastery.
- **Learning Classroom:** next-topic recommendation and matching passages from your own documents.
- **Formula & Tricks Library:** by exam, subject, chapter and topic; bookmarks, revision mode, import your own rules list.
- **Habit Tracker, Performance Analytics, Dashboard:** computed only from your real study time, tasks and answers.

- **AI Assistant and AI question generation (v0.5.0):** uses YOUR free Google Gemini key, pasted in Settings and kept only in your browser. Not the secure server method; free-tier limits and Google's free-tier data terms apply.

### Needs paid services (not available, not faked)
- A server-side AI setup (key hidden on a server): Firebase Blaze plan + Cloud Function.
- Text recognition (OCR) for scanned PDFs, storing the original uploaded files (Firebase Storage needs Blaze), true background push notifications when the app is closed.
- PowerPoint/Excel/image uploads.
