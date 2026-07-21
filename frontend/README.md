# Hubverse Frontend

Platform for campus events, community, and innovation.

---

## 2. First Time Setup (Run Once)

To start working on this project, teammates must clone the repository and install the required dependencies.

Run these commands in your Terminal:

```bash
# Clone the repository to your local machine:
git clone https://github.com/rehantambala/Hubverse_Frontend.git

# Navigate into the project directory:
cd Hubverse_Frontend

# Switch to the development branch (where we integrate all features):
git checkout dev

# Install project dependencies required for React and Vite:
npm install

# Run the development server to view the project in your browser:
npm run dev
```

---

## 3. Before Starting Work (Every Time)

Before you begin working **every single time**, you must update your local code with the latest changes from the team to prevent conflicts.

Run in your Terminal:

```bash
git checkout dev
git pull origin dev
```

This ensures you have the absolute latest project updates before you build on top of them.

---

## 4. Creating a Feature Branch

**No one should code directly in the `dev` branch or `main` branch.**

Always create a new branch for the specific feature you are working on. This copies the current project structure so you can work safely without breaking the main application.

Run this command to create and switch to a new branch:

```bash
git checkout -b feature-your-page-name
```

**Examples of good branch names:**
- `feature-browse-page`
- `feature-profile-page`
- `feature-networking-page`
- `feature-my-events-page`
- `feature-notifications-page`

---

## 5. Coding Your Page

When writing your code, work mainly inside your assigned page folder. Avoid modifying other people's files or core components unless absolutely necessary and communicated.

**Example folders you will work in:**
- `src/pages/Browse`
- `src/pages/Profile`
- `src/pages/MyEvents`
- `src/pages/Networking`
- `src/pages/Notifications`

---

## 6. Saving Your Work (Commit)

Once you've made significant progress or finished a task, you need to "commit" (save) your changes locally.

Run these commands:

```bash
# Stage all your changes to be committed:
git add .

# Save the changes with a clear, descriptive message:
git commit -m "Describe your change clearly"
```

**Good Commit Message Examples:**
- `git commit -m "Add responsive layout to Browse page"`
- `git commit -m "Fix styling issue on EventCard component"`
- `git commit -m "Integrate API data on Profile page"`

---

## 7. Pushing Code to GitHub

After committing your changes, you need to "push" (upload) your local branch to the remote GitHub repository so everyone can see it.

```bash
git push origin feature-your-page-name
```

*Don't forget to replace `feature-your-page-name` with your actual branch name.*

---

## 8. Creating a Pull Request (PR)

After pushing your code to GitHub, you must create a Pull Request.

1. Go to the repository on GitHub.
2. Click the "Compare & pull request" button for your recently pushed branch.
3. Make sure the base branch is set to `dev` (so you are merging into `dev`).
4. Submit the PR.

**The Workflow:**
`feature branch` → `dev`

The team leader will review your code and merge it into the `dev` branch.

---

## 9. Updating After Code is Merged

After your code (or a teammate's code) has been merged into the `dev` branch, you need to pull those latest changes to keep your local environment up to date.

```bash
git checkout dev
git pull origin dev
```

If you still have work to do, you can then `git checkout` back to your active feature branch and merge `dev` into it, or start a new branch.

---

## 10. Important Team Rules

- **Never** push directly to `main`.
- **Never** push directly to `dev`.
- **Always** create a feature branch for your work.
- **Always** pull the latest code (`git pull origin dev`) before starting new work.
- **Test the project** (`npm run dev`) before pushing your code.
- **Write clear commit messages** that describe what you changed.

---

## 11. Project Folder Structure

A clean, high-level view of where things live:

```text
src
├── assets             # Images, Global styles
├── components         # Reusable UI elements
│   ├── ElevateSection
│   ├── EventCard
│   ├── HeroCarousel
│   ├── Navbar
│   └── ScheduleCarousel
│
└── pages              # Main routing pages for the app
    ├── Browse
    ├── Home
    ├── MyEvents
    ├── Networking
    ├── Notifications
    └── Profile
```

---

## 12. Development Workflow Diagram

This is the path our code takes from your machine to production:

`feature branch` (Your local machine)
↓
`Pull Request` (Review stage on GitHub)
↓
`dev branch` (Integration stage on GitHub)
↓
`main branch` (Final stable production version)

---

## 13. Quick Command Summary

Here is a quick reference guide of the commands you'll use most often:

| Run project locally | `npm run dev` |

---

## 14. Environment Variables

Create a `.env` file in the root directory for project configuration:

```bash
# Base URL for images and posters (e.g., upload.hubverse.in)
VITE_API_URL=https://upload.hubverse.in

# API Endpoint prefix
VITE_API_ENDPOINT=/api

# Google OAuth Client ID
VITE_GOOGLE_CLIENT_ID=428099833982-vtc5gl2fc7git63n1helr9t1ethlcj74.apps.googleusercontent.com

# Security keys
VITE_DATA_ENCRYPTION_KEY=...
VITE_HASH_SALT=...
```
