import React from 'react';
import { Volume2, VolumeX, Eye, ArrowLeft, Scale, Sparkles, Shield, LogOut, User, LayoutDashboard } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { soundEffects } from '../audio/SoundEffects';
import { logoutSession } from '../../services/nyayaAuth';

export const Navbar: React.FC<{ onOpenHowToPlay?: () => void }> = ({ onOpenHowToPlay }) => {
  const { 
    currentScreen, 
    setScreen, 
    isMuted, 
    toggleMute, 
    cameraFixedMode, 
    toggleFixedCamera,
    session,
    activeCase,
    resetToCaseSelect,
    authUser,
    setAuthUser,
    resetCharacterCustomizationsLocal
  } = useGameStore();

  const isAdmin = authUser?.role === 'Admin' || authUser?.role === 'Super Admin';

  return (
    <header className="fixed top-0 inset-x-0 z-40 bg-court-bg/85 backdrop-blur-md border-b border-white/10 px-4 md:px-8 py-3 flex items-center justify-between transition-all">
      {/* Brand & Courtroom Badge */}
      <div className="flex items-center space-x-3">
        {currentScreen !== 'welcome' && (
          <button
            onClick={() => {
              soundEffects.playClick();
              if (currentScreen === 'courtroom' || currentScreen === 'verdict') {
                resetToCaseSelect();
              } else {
                setScreen('welcome');
              }
            }}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            title="Back / Return"
          >
            <ArrowLeft size={18} />
          </button>
        )}

        <div className="flex items-center space-x-2 cursor-pointer" onClick={() => setScreen('welcome')}>
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-court-gold to-amber-700 flex items-center justify-center text-black font-bold shadow-court-gold">
            <Scale size={18} />
          </div>
          <div>
            <span className="font-court-title text-base md:text-lg font-bold tracking-wider text-court-cream">
              NYAYA AI
            </span>
            <span className="hidden sm:inline-block ml-2 text-[10px] uppercase tracking-widest text-court-gold px-1.5 py-0.5 rounded bg-court-gold/10 border border-court-gold/20">
              Virtual Courtroom
            </span>
          </div>
        </div>
      </div>

      {/* Center: Case Title & Phase if in Courtroom */}
      {currentScreen === 'courtroom' && activeCase && (
        <div className="hidden md:flex items-center space-x-3 bg-court-walnut/70 border border-court-gold/30 px-3.5 py-1 rounded-full text-xs">
          <span className="text-court-gold font-bold">{activeCase.title}</span>
          <span className="text-white/40">•</span>
          <span className="text-court-cream/80 capitalize">
            {session?.current_phase.replace('_', ' ')}
          </span>
        </div>
      )}

      {/* Right Controls: User Profile, Admin Shortcut, How to Play, Audio, Fixed Camera */}
      <div className="flex items-center space-x-2 sm:space-x-3">
        {/* Admin Dashboard Navigation Shortcut */}
        {isAdmin && (
          <button
            onClick={() => {
              soundEffects.playClick();
              setScreen(currentScreen === 'admin' ? 'welcome' : 'admin');
            }}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
              currentScreen === 'admin'
                ? 'bg-amber-500/20 text-amber-300 border-amber-400/50 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                : 'text-amber-400/90 hover:text-amber-300 hover:bg-amber-400/10 border-amber-500/30'
            }`}
            title="Open Admin Dashboard"
          >
            <Shield size={14} className="text-amber-400" />
            <span className="hidden sm:inline">{currentScreen === 'admin' ? 'Exit Admin' : 'Admin'}</span>
          </button>
        )}

        {/* Authenticated User Pill */}
        {authUser && (
          <div className="hidden md:flex items-center space-x-2 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs">
            <User size={13} className="text-court-gold" />
            <span className="font-medium text-white/90 truncate max-w-[120px]">
              {authUser.full_name || authUser.username}
            </span>
            <span className={`text-[10px] uppercase font-bold px-1.5 py-0.2 rounded border ${
              isAdmin 
                ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' 
                : 'bg-blue-500/20 text-blue-300 border-blue-500/30'
            }`}>
              {authUser.role}
            </span>
          </div>
        )}

        {onOpenHowToPlay && currentScreen !== 'admin' && (
          <button
            onClick={() => {
              soundEffects.playClick();
              onOpenHowToPlay();
            }}
            className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-court-gold hover:bg-court-gold/10 border border-court-gold/30 transition-colors"
          >
            <Sparkles size={14} />
            <span>How to Play</span>
          </button>
        )}

        <button
          onClick={toggleFixedCamera}
          className={`px-2.5 py-1.5 rounded-lg text-xs flex items-center space-x-1 border transition-colors ${
            cameraFixedMode 
              ? 'border-court-gold text-court-gold bg-court-gold/10' 
              : 'border-white/10 text-white/60 hover:text-white'
          }`}
          title="Toggle Fixed / Orbit Camera"
        >
          <Eye size={15} />
          <span className="hidden sm:inline">{cameraFixedMode ? 'Fixed Cam' : 'Orbit Cam'}</span>
        </button>

        <button
          onClick={toggleMute}
          className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-court-gold transition-colors"
          title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
        >
          {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>

        {/* Character Studio Shortcut */}
        {authUser && currentScreen !== 'courtroom' && currentScreen !== 'verdict' && (
          <button
            onClick={() => {
              soundEffects.playClick();
              setScreen('character_studio');
            }}
            className={`hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              currentScreen === 'character_studio'
                ? 'bg-court-gold/20 text-court-gold border-court-gold/50'
                : 'text-court-cream/80 hover:text-court-gold hover:bg-court-gold/10 border-white/15'
            }`}
            title="Open 3D Lawyer Character Studio"
          >
            <User size={13} />
            <span>Studio</span>
          </button>
        )}

        {/* Logout Button — revokes session and returns directly to Constitution Book */}
        {authUser && (
          <button
            onClick={async () => {
              soundEffects.playClick();
              await logoutSession();
              resetCharacterCustomizationsLocal();
              resetToCaseSelect();
              setScreen('welcome');
              setAuthUser(null);
            }}
            className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-colors"
            title="Log Out of NYAYA AI"
          >
            <LogOut size={16} />
          </button>
        )}
      </div>
    </header>
  );
};
