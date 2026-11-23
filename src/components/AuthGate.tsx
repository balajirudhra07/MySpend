import { IndianRupee, ShieldCheck, Smartphone, TrendingUp } from 'lucide-react';

interface AuthGateProps {
  onGoogleSignIn: () => void;
  onContinueLocal: () => void;
  signingIn: boolean;
  authError: string | null;
}

export function AuthGate({ onGoogleSignIn, onContinueLocal, signingIn, authError }: AuthGateProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-7 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <IndianRupee className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">MySpend</h1>
            <p className="text-xs text-slate-500">Personal Expense Tracker in ₹</p>
          </div>
        </div>

        <h2 className="text-xl font-semibold text-slate-900 text-balance mb-2">
          Track daily spending, shop habits, and category budgets
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          Sign in with Google to sync your expenses, custom categories, smart shop mappings, and budgets securely with Cloud Firestore and local SQLite persistence.
        </p>

        <div className="space-y-3 mb-6 text-sm text-slate-700">
          <div className="flex items-start gap-3">
            <Smartphone className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
            <span>Fast daily entry with Smart Shop Recognition (D-Mart, Indian Oil, Aavin & more)</span>
          </div>
          <div className="flex items-start gap-3">
            <TrendingUp className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
            <span>Interactive pie & bar reports with PDF & CSV export</span>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
            <span>Cloud Firestore + offline local SQLite database persistence</span>
          </div>
        </div>

        {authError && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {authError}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={signingIn}
            onClick={onGoogleSignIn}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors"
          >
            {signingIn ? 'Signing in...' : 'Sign in with Google'}
          </button>

          <button
            type="button"
            disabled={signingIn}
            onClick={onContinueLocal}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-sm transition-colors"
          >
            Continue Offline (Local SQLite)
          </button>
        </div>
      </div>
    </div>
  );
}
