# How to Connect `nyaya-auth-portal` to NYAYA AI

Follow these 3 quick steps on your laptop after unzipping `nyaya-auth-portal`.

---

## Step 1: Copy `nyayaAuth.ts` into the NYAYA AI Frontend

Copy `integration/nyayaAuth.ts` into:
```
nyaya-ai/frontend/src/services/nyayaAuth.ts
```

*(Optional)* If you run the Auth Portal on a custom port, create `nyaya-ai/frontend/.env`:
```ini
VITE_AUTH_PORTAL_URL=http://127.0.0.1:8001
```

---

## Step 2: Gate `App.tsx` Behind Login

Open `nyaya-ai/frontend/src/App.tsx` and update it so unauthenticated visitors are redirected to the Login page and authenticated users see NYAYA AI:

```tsx
import React, { useEffect, useState } from 'react';
import { useGameStore } from './store/useGameStore';
import { Navbar } from './components/common/Navbar';
import { HowToPlayModal } from './components/common/HowToPlayModal';
import { WelcomeScreen } from './components/screens/WelcomeScreen';
import { DifficultyScreen } from './components/screens/DifficultyScreen';
import { CaseSelectScreen } from './components/screens/CaseSelectScreen';
import { CustomCasePrepScreen } from './components/screens/CustomCasePrepScreen';
import { EvidenceBriefingScreen } from './components/screens/EvidenceBriefingScreen';
import { CourtroomScreen } from './components/screens/CourtroomScreen';
import { VerdictScorecardScreen } from './components/screens/VerdictScorecardScreen';
import {
  AuthUser,
  verifySession,
  getLoginRedirectUrl,
} from './services/nyayaAuth';

export const App: React.FC = () => {
  const { currentScreen, loadCases } = useGameStore();
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const user = await verifySession();
      if (!active) return;
      if (!user) {
        window.location.href = getLoginRedirectUrl();
        return;
      }
      setAuthUser(user);
      setAuthChecked(true);
      loadCases();
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#0F0B08] text-court-cream flex items-center justify-center font-sans">
        <div className="text-center space-y-2">
          <p className="font-court-title text-xl text-court-gold">NYAYA AI</p>
          <p className="text-sm text-white/70">Verifying advocate credentials...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0F0B08] text-court-cream flex flex-col font-sans selection:bg-court-gold selection:text-black">
      {/* Top Persistent Navigation */}
      <Navbar
        onOpenHowToPlay={() => setIsHowToPlayOpen(true)}
        authUser={authUser}
      />

      {/* Screen Routing */}
      <main className="flex-1 w-full flex flex-col">
        {currentScreen === 'welcome' && (
          <WelcomeScreen onOpenHowToPlay={() => setIsHowToPlayOpen(true)} />
        )}
        {currentScreen === 'difficulty' && <DifficultyScreen />}
        {currentScreen === 'case_select' && <CaseSelectScreen />}
        {currentScreen === 'custom_case_prep' && <CustomCasePrepScreen />}
        {currentScreen === 'evidence_briefing' && <EvidenceBriefingScreen />}
        {currentScreen === 'courtroom' && <CourtroomScreen />}
        {currentScreen === 'verdict' && <VerdictScorecardScreen />}
      </main>

      {/* Global How to Play Modal */}
      <HowToPlayModal
        isOpen={isHowToPlayOpen}
        onClose={() => setIsHowToPlayOpen(false)}
      />
    </div>
  );
};

export default App;
```

---

## Step 3: Add User Badge & Logout Button in `Navbar.tsx`

In `nyaya-ai/frontend/src/components/common/Navbar.tsx`:

1. Import `LogOut` from `lucide-react` and `AuthUser, logoutAndRedirect` from `../../services/nyayaAuth`:
   ```tsx
   import { Volume2, VolumeX, Eye, ArrowLeft, Scale, Sparkles, LogOut } from 'lucide-react';
   import { AuthUser, logoutAndRedirect } from '../../services/nyayaAuth';
   ```
2. Update the component props:
   ```tsx
   export const Navbar: React.FC<{
     onOpenHowToPlay?: () => void;
     authUser?: AuthUser | null;
   }> = ({ onOpenHowToPlay, authUser }) => {
   ```
3. Inside the right-side controls `<div className="flex items-center space-x-2 sm:space-x-3">`, add:
   ```tsx
   {authUser && (
     <div className="flex items-center space-x-2 pl-2 border-l border-white/10">
       <span className="hidden md:inline text-xs text-court-cream/80">
         {authUser.full_name}
       </span>
       <button
         onClick={() => {
           soundEffects.playClick();
           logoutAndRedirect();
         }}
         className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-950/60 hover:bg-red-900/70 text-red-200 border border-red-500/30 transition-colors"
         title="Logout"
       >
         <LogOut size={14} />
         <span className="hidden sm:inline">Logout</span>
       </button>
     </div>
   )}
   ```

---

## Step 4: Run Everything Together

1. **Terminal 1 — Auth Portal + Database (`nyaya-auth-portal/`):**
   - Windows: double-click `start-auth.bat` (or run `python server.py`)
   - Mac/Linux: `./start-auth.sh` (or `python3 server.py`)
   - Runs at `http://127.0.0.1:8001`

2. **Terminal 2 — NYAYA AI Backend (`nyaya-ai/backend/`):**
   - Run Uvicorn on `http://127.0.0.1:8000`

3. **Terminal 3 — NYAYA AI Frontend (`nyaya-ai/frontend/`):**
   - Run `npm run dev` on `http://localhost:5173`

Open `http://localhost:5173` — it will automatically send you to `http://127.0.0.1:8001/login`, verify your credentials against `database/nyaya_auth.db`, and redirect you back into the courtroom!
