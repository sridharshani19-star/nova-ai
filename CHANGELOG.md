## 0.7.2
- Heading detection ignores lines repeated on many pages (page headers such as 'Previous Year Questions, Chapter-wise'), so they are no longer offered as chapters or topics.

## 0.7.1
- Fixed the failed deploy: the app file had grown past the 2 MB offline-cache limit. Formatting and maths code now loads only when an AI answer or lesson is shown, and the limit was raised.

## 0.7.0
- Learning Classroom: new AI lesson per topic (concept, formulas and shortcuts, 4 worked examples with steps, common mistakes, quick check). It uses matching passages from your uploaded material and names the document and page; otherwise it says it is general knowledge.
- Difficulty follows your real results on the topic (beginner, intermediate, advanced).
- 'Add 5 practice questions' writes AI questions for that topic at your level, labelled AI.
- Lessons are saved per topic and can be deleted.

## 0.6.3
- PDFs printed in two columns are now read column by column (before, left and right columns were mixed into one line).
- Exam tags such as 'Source: 15 Jun 2026 | Shift 2 | Q.12 Section : Mathematics' and running page headers are removed from questions.
- Questions that still look odd are kept and marked 'check' instead of being skipped.
- New button to remove the questions already added from a file, so a file can be re-read cleanly.

## 0.6.2
- Question extraction: options printed two per line, such as '(a) 1 km (b) 2km', are now split into separate options.
- Re-adding a question whose options changed no longer counts as a duplicate.

## 0.6.1
- Fixed: finishing a practice or mock test failed with 'Unsupported field value: undefined'. Results now save.
- Questions found in a file whose layout is mixed up (two columns, exam headers inside options) are now skipped and counted instead of saved.

## 0.6.0
- Study Materials: scanned PDFs are read with free on-device text recognition (OCR, English), Excel (.xlsx) and CSV files are accepted, limit raised to 60 MB.
- After upload NOVA reports unreadable pages and possible missing or out-of-order pages (from printed page numbers).
- New 'Questions' tab: finds multiple-choice questions with answers in a file, keeps the page number, and adds them to the Question bank. Nothing is guessed.

## 0.5.4
- AI answers are now shown with proper formatting: headings, bold, lists, tables and maths fractions (free, on-device renderer).
- AI answers follow the method the student names and no longer greet every time.
- Model name can be changed freely in Settings; the AI request times out after 60 seconds with a clear message.

## 0.5.0
- AI Assistant chat (bring your own Gemini key), conversation history, document passages as reference, AI-generated practice questions (labelled), Explain with AI from the Classroom, AI key section in Settings.

## 0.4.0
- Practice Zone, Mock Examinations, Revision Centre, Learning Classroom, Formula & Tricks Library, Smart Reminders, Habit Tracker, Performance Analytics, Yearly Calendar.
- Google sign-in, password reset, Word (.docx) upload, drag-and-drop syllabus ordering, task editing, dashboard weekly/monthly progress, productivity and weak-topic alerts.
- Removed development phase badges from the interface.

## 0.3.0
- Study Materials (PDF/TXT text + headings + search), Study Planner, Monthly Calendar, dashboard wiring. No AI.

# Changelog
## 0.2.0 – Firebase edition
Rebuilt on React + Vite + Firebase Auth/Firestore/Hosting with GitHub Actions deployment and PWA install. Same Phase 1 features as 0.1.0.
