# Auth Routing & Login-First Flow

## Overview
Hubverse enforces a **login-first** policy: any unauthenticated user who visits / 
or any protected route is immediately redirected to /login.

## How It Works

### 1. AuthContext (loading gate)
File: rontend/src/context/AuthContext.jsx

- On mount, onAuthStateChanged fires to resolve Firebase auth state
- While resolving (loading=true): renders a branded spinner — NO blank screen
- After resolve:
  - **Authenticated** → sets user + starts Firestore onSnapshot for userData
  - **Unauthenticated** → sets user=null, clears localStorage

### 2. RoleBasedHome ( /  route)
File: rontend/src/App.jsx — RoleBasedHome() function

`
/ (root) hit
  └─ AuthContext loading? → show branded spinner
  └─ user === null? → Navigate to /login   ✅ LOGIN FIRST
  └─ localRole === admin? → /admin
  └─ localRole === superadmin? → /superadmin
  └─ localRole === headadmin? → /headadmin
  └─ userData not loaded yet? → show Home (non-admin users)
  └─ ctxRole check → redirect admins, show Home for students
`

### 3. ProtectedRoute
File: rontend/src/components/ProtectedRoute.jsx

All user-facing routes (browse, my-events, networking, etc.) are wrapped:
`jsx
<ProtectedRoute>
  // if !user → Navigate to /login with state.from saved
  // if user → render children
</ProtectedRoute>
`

## Login Flow
1. User hits / → RoleBasedHome → <Navigate to="/login" />
2. Login page shows **Google Sign-In** (email is paused)
3. On success → processLoggedInUser() → role-based redirect:
   - headadmin/master → /headadmin
   - superadmin → /superadmin  
   - dmin/host → /admin
   - user/student → / (Home)

## Known Fixes Applied (2026-09-26)

### Fix 1: Blank screen on first open
**Problem:** AuthContext used {!loading && children} which showed a blank 
white page for 1-3 seconds while Firebase resolved auth.

**Fix:** Replaced with a branded loading spinner that renders during the loading phase.

### Fix 2: Home page hanging blank
**Problem:** RoleBasedHome returned 
ull when userData was not yet loaded 
from Firestore, causing an infinite blank state if Firestore was slow or failed.

**Fix:** Changed eturn null to eturn <Home /> so the page renders 
immediately — Home can fetch its own data independently.

## Route Protection Summary

| Route | Protection |
|-------|------------|
| / | RoleBasedHome → redirects to /login if unauthenticated |
| /browse, /my-events, /networking, /notifications | ProtectedRoute |
| /profile | ProtectedRoute + RoleAwareProfileRedirect |
| /admin/* | RoleGuard (role: admin) |
| /superadmin/* | RoleGuard (role: superadmin) |
| /headadmin/* | RoleGuard (role: headadmin, master) |
| /login, /register | Public |
| /privacy-policy, /terms, etc. | Public |
