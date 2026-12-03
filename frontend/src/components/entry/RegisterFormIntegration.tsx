import React, { useState } from 'react';
import { UserPlus, Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';
import { AuthUser, registerWithPortalApi } from '../../services/nyayaAuth';

interface RegisterFormIntegrationProps {
  onRegisterSuccess: (user: AuthUser) => void;
  onSwitchToLogin: () => void;
}

export const RegisterFormIntegration: React.FC<RegisterFormIntegrationProps> = ({
  onRegisterSuccess,
  onSwitchToLogin,
}) => {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [alert, setAlert] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlert(null);

    if (password !== confirmPassword) {
      setAlert({ type: 'error', message: 'Passwords do not match.' });
      return;
    }

    setIsLoading(true);
    try {
      const data = await registerWithPortalApi({
        full_name: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
      });
      setAlert({
        type: 'success',
        message: `Account created for ${data.user.full_name}. Entering NYAYA AI...`,
      });
      setTimeout(() => {
        onRegisterSuccess(data.user);
      }, 450);
    } catch (err: any) {
      const msg =
        err?.message || 'Unable to reach Auth Server. Please verify server.py is running.';
      setAlert({
        type: 'error',
        message:
          msg === 'Failed to fetch'
            ? 'Unable to reach Auth Server. Please verify server.py is running.'
            : msg,
      });
      setIsLoading(false);
    }
  };

  return (
    <div className="relative h-full flex flex-col justify-between p-5 sm:p-6 select-none">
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
          <UserPlus size={11} />
          <span>Bar Enrollment</span>
        </div>

        <h1 className="mt-1.5 font-court-title text-lg sm:text-xl font-extrabold text-[#111C33] tracking-wide">
          Register as an Advocate
        </h1>
        <p className="mt-0.5 text-[11px] text-[#2C3A52]/85 leading-snug">
          Create your courtroom record directly inside the Constitution of India.
        </p>
      </div>

      {/* Alert Banner */}
      {alert && (
        <div
          role="alert"
          className={`relative z-10 mt-2 px-3 py-1.5 rounded-lg text-[11px] flex items-start space-x-2 border ${
            alert.type === 'success'
              ? 'bg-emerald-900/10 border-emerald-700/35 text-emerald-900'
              : 'bg-red-900/10 border-red-700/35 text-red-900'
          }`}
        >
          {alert.type === 'success' ? (
            <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0 text-emerald-700" />
          ) : (
            <AlertCircle size={14} className="mt-0.5 flex-shrink-0 text-red-700" />
          )}
          <span className="font-medium leading-snug">{alert.message}</span>
        </div>
      )}

      {/* Registration Form */}
      <form onSubmit={handleSubmit} noValidate className="relative z-10 space-y-2.5 my-auto py-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="nyaya-reg-fullname"
              className="block text-[10px] font-bold uppercase tracking-wider text-[#182642] mb-0.5"
            >
              Full Name
            </label>
            <input
              id="nyaya-reg-fullname"
              name="full_name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Priya Sharma"
              disabled={isLoading}
              className="w-full px-3 py-1.5 rounded-lg bg-[#FFFDF8]/90 border border-amber-900/25 text-xs text-[#111C33] placeholder-[#111C33]/40 focus:outline-none focus:border-amber-700"
              required
            />
          </div>

          <div>
            <label
              htmlFor="nyaya-reg-username"
              className="block text-[10px] font-bold uppercase tracking-wider text-[#182642] mb-0.5"
            >
              Username
            </label>
            <input
              id="nyaya-reg-username"
              name="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. priya.sharma"
              disabled={isLoading}
              className="w-full px-3 py-1.5 rounded-lg bg-[#FFFDF8]/90 border border-amber-900/25 text-xs text-[#111C33] placeholder-[#111C33]/40 focus:outline-none focus:border-amber-700"
              required
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="nyaya-reg-email"
            className="block text-[10px] font-bold uppercase tracking-wider text-[#182642] mb-0.5"
          >
            Email Address
          </label>
          <input
            id="nyaya-reg-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="priya@example.com"
            disabled={isLoading}
            className="w-full px-3 py-1.5 rounded-lg bg-[#FFFDF8]/90 border border-amber-900/25 text-xs text-[#111C33] placeholder-[#111C33]/40 focus:outline-none focus:border-amber-700"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="nyaya-reg-password"
              className="block text-[10px] font-bold uppercase tracking-wider text-[#182642] mb-0.5"
            >
              Password (min 6)
            </label>
            <div className="relative">
              <input
                id="nyaya-reg-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                disabled={isLoading}
                className="w-full px-3 py-1.5 pr-12 rounded-lg bg-[#FFFDF8]/90 border border-amber-900/25 text-xs text-[#111C33] placeholder-[#111C33]/40 focus:outline-none focus:border-amber-700"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-[#7A5210]"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={12} /> : <Eye size={12} />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="nyaya-reg-confirm"
              className="block text-[10px] font-bold uppercase tracking-wider text-[#182642] mb-0.5"
            >
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="nyaya-reg-confirm"
                name="confirm_password"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                disabled={isLoading}
                className="w-full px-3 py-1.5 pr-12 rounded-lg bg-[#FFFDF8]/90 border border-amber-900/25 text-xs text-[#111C33] placeholder-[#111C33]/40 focus:outline-none focus:border-amber-700"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-[#7A5210]"
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirm ? <EyeOff size={12} /> : <Eye size={12} />}
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-2 px-4 rounded-lg bg-gradient-to-r from-[#142038] via-[#1D2E50] to-[#142038] hover:from-[#1B2B4B] hover:to-[#233860] text-[#F5D076] font-court-title font-bold text-xs sm:text-sm tracking-wider shadow-md border border-amber-500/40 flex items-center justify-center space-x-2 transition-all disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              <span>Creating Advocate Record...</span>
            </>
          ) : (
            <span>Create Account & Enter</span>
          )}
        </button>
      </form>

      {/* In-Book Back to Login Switch */}
      <div className="relative z-10 pt-2 border-t border-amber-900/15 flex items-center justify-between text-[11px] text-[#2C3A52]/85">
        <button
          type="button"
          onClick={onSwitchToLogin}
          disabled={isLoading}
          className="inline-flex items-center space-x-1 font-bold text-[#8B5E12] hover:text-[#6B4408] underline underline-offset-2"
        >
          <ArrowLeft size={12} />
          <span>Already registered? Sign in</span>
        </button>
        <span className="text-[10px] text-[#2C3A52]/55">Advocate Role</span>
      </div>
    </div>
  );
};
