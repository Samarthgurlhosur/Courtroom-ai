import React, { useEffect, useState } from 'react';
import { Scale } from 'lucide-react';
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
import { AdminDashboard } from './components/admin/AdminDashboard';
import { verifySession, getLoginRedirectUrl } from './services/nyayaAuth';

export const App: React.FC = () => {
  const { currentScreen, setScreen, loadCases, authUser, setAuthUser } = useGameStore();
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  useEffect(() => {
    loadCases();

    const authenticate = async () => {
      try {
        const user = await verifySession();
        if (!user) {
          // Redirect unauthenticated visitor to the Nyaya Auth Portal
          window.location.href = getLoginRedirectUrl();
          return;
        }
        setAuthUser(user);

        // Check if admin screen requested
        const url = new URL(window.location.href);
        const screenParam = url.searchParams.get('screen') || window.location.hash.replace('#', '');
        if (screenParam === 'admin' && (user.role === 'Admin' || user.role === 'Super Admin')) {
          setScreen('admin');
        }
      } catch (err) {
        console.warn('Authentication check failed:', err);
        window.location.href = getLoginRedirectUrl();
      } finally {
        setIsAuthChecking(false);
      }
    };

    authenticate();
  }, []);

  if (isAuthChecking && !authUser) {
    return (
      <div className="min-h-screen bg-[#0A0705] text-court-cream flex flex-col items-center justify-center font-sans">
        <div className="flex flex-col items-center space-y-4 p-8 rounded-2xl bg-stone-900/60 border border-amber-500/20 backdrop-blur-md">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-court-gold to-amber-700 flex items-center justify-center text-black font-bold shadow-court-gold animate-pulse">
            <Scale size={26} />
          </div>
          <div className="text-center">
            <h2 className="text-lg font-bold text-white tracking-wide font-court-title">NYAYA AI</h2>
            <p className="text-xs text-amber-400/80 mt-1">Authenticating Judicial Session...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0F0B08] text-court-cream flex flex-col font-sans selection:bg-court-gold selection:text-black">
      {/* Top Persistent Navigation */}
      <Navbar onOpenHowToPlay={() => setIsHowToPlayOpen(true)} />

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
        {currentScreen === 'admin' && <AdminDashboard />}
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
