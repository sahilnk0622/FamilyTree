import { useState } from 'react';
import { Cloud, Database, HardDrive, LogOut, Trash2, UploadCloud } from 'lucide-react';
import { useFamily } from '../context/FamilyContext';
import { isFirebaseConfigured } from '../services/firebase';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function SettingsPage() {
  const {
    user,
    storageMode,
    members,
    mutating,
    signInCloud,
    signOutCloud,
    syncLocalToCloud,
    loadSampleFamily,
    removeSampleFamily,
  } = useFamily();
  const [confirmRemoveSample, setConfirmRemoveSample] = useState(false);

  const hasDemoRecords = members.some((m) => m.isDemo);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F5F5F5]">Settings</h1>
        <p className="text-sm text-[#A3A3A3] mt-1">
          Configure Firebase Firestore cloud synchronization, sample family records, and logical
          inference rules.
        </p>
      </div>

      {/* Firebase Cloud Persistence */}
      <section className="bg-[#151C17] border border-[#263329] rounded-xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#F5F5F5] flex items-center gap-2">
              {storageMode === 'firestore' ? (
                <Cloud className="w-5 h-5 text-[#22C55E]" />
              ) : (
                <HardDrive className="w-5 h-5 text-[#FF8C00]" />
              )}
              <span>Database &amp; Cloud Sync</span>
            </h2>
            <p className="text-xs text-[#A3A3A3]">
              Active storage:{' '}
              <span className="text-[#F5F5F5] font-medium">
                {storageMode === 'firestore'
                  ? 'Firebase Firestore (Authenticated Cloud Database)'
                  : 'Local Server Workspace (Sign in with Google for Firebase Firestore)'}
              </span>
            </p>
          </div>
        </div>

        {user ? (
          <div className="p-4 rounded-xl bg-[#0B0F0C] border border-[#222D25] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-medium text-[#F5F5F5] truncate">
                {user.displayName || 'Authenticated User'}
              </p>
              <p className="text-xs text-[#A3A3A3] truncate">{user.email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={mutating}
                onClick={() => void syncLocalToCloud()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1D2820] hover:bg-[#263329] border border-[#2A372D] text-xs font-medium text-[#F5F5F5] transition-colors"
              >
                <UploadCloud className="w-3.5 h-3.5 text-[#22C55E]" />
                Import Local Records
              </button>
              <button
                type="button"
                onClick={() => void signOutCloud()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#151C17] hover:bg-[#1D2820] border border-[#2A372D] text-xs font-medium text-[#A3A3A3] hover:text-[#F5F5F5] transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-[#0B0F0C] border border-[#222D25] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-[#A3A3A3] max-w-md">
              {isFirebaseConfigured
                ? 'Sign in with Google to persist your family members and facts privately in Firebase Firestore across devices.'
                : 'Firebase configuration was not detected.'}
            </p>
            {isFirebaseConfigured && (
              <button
                type="button"
                onClick={() => void signInCloud()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
              >
                <Cloud className="w-4 h-4" />
                Sign In with Google
              </button>
            )}
          </div>
        )}
      </section>

      {/* Optional Sample Data Management */}
      <section className="bg-[#151C17] border border-[#263329] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[#FF8C00]" />
          <h2 className="font-display text-lg font-semibold text-[#F5F5F5]">
            Sample Family Dataset
          </h2>
        </div>
        <p className="text-xs text-[#A3A3A3] leading-relaxed">
          Load a 7-member sample family (Ravi, Priya, Arjun, Ananya, Meera, Kiran, Kabir) clearly
          marked as <span className="text-[#FF8C00]">Sample</span> to demonstrate multi-generation
          inference. You can remove sample records at any time without affecting your own entries.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={mutating}
            onClick={() => void loadSampleFamily()}
            className="px-4 py-2 rounded-lg bg-[#1D2820] hover:bg-[#263329] border border-[#2A372D] text-xs font-medium text-[#F5F5F5] transition-colors disabled:opacity-50"
          >
            Load Sample Family
          </button>
          {hasDemoRecords && (
            <button
              type="button"
              disabled={mutating}
              onClick={() => setConfirmRemoveSample(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC2626]/15 hover:bg-[#DC2626]/25 border border-[#DC2626]/40 text-xs font-medium text-[#FCA5A5] transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove Sample Data
            </button>
          )}
        </div>
      </section>

      {/* Logical Rules Reference */}
      <section className="bg-[#151C17] border border-[#263329] rounded-xl p-6 space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#F5F5F5]">
          Active Inference Rule Set
        </h2>
        <div className="space-y-2 text-xs font-mono text-[#D4D4D4] bg-[#0B0F0C] border border-[#222D25] rounded-xl p-4">
          <p>parent_of(P, C) :- father_of(P, C) ; mother_of(P, C).</p>
          <p>child_of(C, P) :- parent_of(P, C).</p>
          <p>sibling_of(A, B) :- parent_of(P, A), parent_of(P, B), A \= B.</p>
          <p>grandparent_of(G, C) :- parent_of(G, P), parent_of(P, C), G \= C.</p>
          <p>grandchild_of(C, G) :- grandparent_of(G, C).</p>
          <p>aunt_or_uncle(U, N) :- sibling_of(U, P), parent_of(P, N), not parent_of(U, N).</p>
          <p>cousin_of(A, B) :- parent_of(P1, A), parent_of(P2, B), sibling_of(P1, P2), not sibling_of(A, B).</p>
        </div>
      </section>

      <ConfirmDialog
        open={confirmRemoveSample}
        title="Remove Sample Family Records?"
        description="Only records marked Sample will be deleted. Any custom members or facts you created will be preserved."
        confirmLabel="Remove Sample Data"
        busy={mutating}
        onCancel={() => setConfirmRemoveSample(false)}
        onConfirm={async () => {
          await removeSampleFamily();
          setConfirmRemoveSample(false);
        }}
      />
    </div>
  );
}
