import React, { useState } from 'react';
import { Scale, Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';
import { AuthUser, loginWithPortalApi } from '../../services/nyayaAuth';

interface LoginFormIntegrationProps {
  onLoginSuccess: (user: AuthUser) => void;
  onSwitchToRegister: () => void;
}

export const LoginFormIntegration: React.FC<LoginFormIntegrationProps> = ({
  onLoginSuccess,
  onSwitchToRegister,
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [alert, setAlert] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlert(null);

    const trimmedId = identifier.trim();
    if (!trimmedId || !password) {
      setAlert({
        type: 'error',
        message: 'Please enter both your email/username and password.',
      });
      return;
    }

    setIsLoading(true);
    try {
      const data = await loginWithPortalApi(trimmedId, password);
      setAlert({
        type: 'success',
        message: `Authenticated as ${data.user.full_name}. Entering NYAYA AI...`,
      });
      setTimeout(() => {
        onLoginSuccess(data.user);
      }, 450);
    } catch (err: any) {
      const msg = err?.message || 'Unable to reach Auth Server. Please verify server.py is running.';
      setAlert({
        type: 'error',
        message: msg === 'Failed to fetch'
          ? 'Unable to reach Auth Server. Please verify server.py is running.'
          : msg,
      });
      setIsLoading(false);
    }
  };

  return (
    <div className="relative h-full flex flex-col justify-between p-5 sm:p-7 select-none">
      {/* Left-Edge Spine Gutter Shadow */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-10"
        style={{
          background: 'linear-gradient(to right, rgba(45, 30, 15, 0.22), transparent)',
        }}
      />

      {/* Decorative Double Page Border */}
      <div className="pointer-events-none absolute inset-3 border border-amber-800/20 rounded-sm" />

      {/* Header */}
      <div className="relative z-10">
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-amber-700/15 border border-amber-800/25 text-[#7A5210] text-[10px] font-bold uppercase tracking-widest">
          <Scale size={11} />
          <span>Counsel Verification</span>
        </div>

        <h1 className="mt-2 font-court-title text-xl sm:text-2xl font-extrabold text-[#111C33] tracking-wide">
          Advocate Sign In
        </h1>
        <p className="mt-1 text-xs text-[#2C3A52]/85 leading-relaxed">
          Sign in with your courtroom credentials to enter the NYAYA AI 3D Virtual Courtroom.
        </p>
      </div>

      {/* Alert Banner */}
      {alert && (
        <div
          role="alert"
          className={`relative z-10 mt-3 px-3 py-2 rounded-lg text-xs flex items-start space-x-2 border ${
            alert.type === 'success'
              ? 'bg-emerald-900/10 border-emerald-700/35 text-emerald-900'
              : 'bg-red-900/10 border-red-700/35 text-red-900'
          }`}
        >
          {alert.type === 'success' ? (
            <CheckCircle2 size={15} className="mt-0.5 flex-shrink-0 text-emerald-700" />
          ) : (
            <AlertCircle size={15} className="mt-0.5 flex-shrink-0 text-red-700" />
          )}
          <span className="font-medium leading-snug">{alert.message}</span>
        </div>
      )}

      {/* Existing Login Form */}
      <form onSubmit={handleSubmit} noValidate className="relative z-10 space-y-3.5 my-auto py-3">
        <div>
          <label
            htmlFor="nyaya-identifier"
            className="block text-[11px] font-bold uppercase tracking-wider text-[#182642] mb-1"
          >
            Email or Username
          </label>
          <input
            id="nyaya-identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="advocate@nyaya.ai or arjun.mehta"
            disabled={isLoading}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFDF8]/90 border border-amber-900/25 text-sm text-[#111C33] placeholder-[#111C33]/40 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-600/20 transition-all"
            required
          />
        </div>

        <div>
          <label
            htmlFor="nyaya-password"
            className="block text-[11px] font-bold uppercase tracking-wider text-[#182642] mb-1"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="nyaya-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              disabled={isLoading}
              className="w-full px-3.5 py-2.5 pr-16 rounded-lg bg-[#FFFDF8]/90 border border-amber-900/25 text-sm text-[#111C33] placeholder-[#111C33]/40 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-600/20 transition-all"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center space-x-1 px-2 py-1 rounded text-[11px] font-semibold text-[#7A5210] hover:bg-amber-800/10 transition-colors"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={13} /> : <Eye size={13} />}
              <span>{showPassword ? 'Hide' : 'Show'}</span>
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-[#142038] via-[#1D2E50] to-[#142038] hover:from-[#1B2B4B] hover:to-[#233860] text-[#F5D076] font-court-title font-bold text-sm tracking-wider shadow-md border border-amber-500/40 flex items-center justify-center space-x-2 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              <span>Verifying Credentials...</span>
            </>
          ) : (
            <>
              <span>Enter Courtroom</span>
              <ArrowRight size={15} />
            </>
          )}
        </button>
      </form>

      {/* Footer / In-Book Registration Switch */}
      <div className="relative z-10 pt-3 border-t border-amber-900/15 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#2C3A52]/80">
        <span>
          New to NYAYA AI?{' '}
          <button
            type="button"
            onClick={onSwitchToRegister}
            disabled={isLoading}
            className="font-bold text-[#8B5E12] hover:text-[#6B4408] underline underline-offset-2"
          >
            Register as an Advocate
          </button>
        </span>
        <span className="text-[10px] text-[#2C3A52]/55">Local SQLite Auth</span>
      </div>
    </div>
  );
};
