import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Cloud,
  Database,
  GitFork,
  HardDrive,
  LayoutDashboard,
  Link2,
  Menu,
  Network,
  Search,
  Settings,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useFamily } from '../context/FamilyContext';
import { ToastContainer } from '../components/ToastContainer';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/members', label: 'Family Members', icon: Users },
  { to: '/add-member', label: 'Add Member', icon: UserPlus },
  { to: '/relationships', label: 'Relationships', icon: Link2 },
  { to: '/explorer', label: 'Relationship Explorer', icon: Search },
  { to: '/tree', label: 'Family Tree', icon: GitFork },
  { to: '/knowledge-base', label: 'Knowledge Base', icon: Database },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function BrandLogo() {
  return (
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-lg bg-[#1D2820] border border-[#2A372D] flex items-center justify-center shrink-0">
        <Network className="w-5 h-5 text-[#FF8C00]" aria-hidden="true" />
      </div>
      <span className="font-display font-bold text-base tracking-tight text-[#F5F5F5] whitespace-nowrap">
        FAMILY TREE
      </span>
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { storageMode, user, signInCloud, knowledgeBase } = useFamily();

  const currentNav =
    NAV_ITEMS.find((item) => item.to === location.pathname) ?? NAV_ITEMS[0];

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#FF8C00]/15 text-[#FF8C00] border border-[#FF8C00]/30'
                  : 'text-[#A3A3A3] hover:text-[#F5F5F5] hover:bg-[#1D2820] border border-transparent'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#0B0F0C] text-[#F5F5F5] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#111713] border-r border-[#222D25] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center border-b border-[#222D25]">
          <BrandLogo />
        </div>

        {renderNavLinks()}

        <div className="p-4 border-t border-[#222D25] space-y-3">
          <div className="text-xs text-[#A3A3A3] space-y-1">
            <div className="flex items-center gap-2 text-[#F5F5F5] font-medium">
              {storageMode === 'firestore' ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                  <span>Firebase Cloud Sync</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5 text-[#FF8C00] shrink-0" />
                  <span>Local Workspace</span>
                </>
              )}
            </div>
            <p className="text-[12px] text-[#A3A3A3] truncate">
              {user?.email ? user.email : 'Sign in for cloud persistence'}
            </p>
          </div>
          <div className="text-xs text-[#A3A3A3] tabular-nums flex items-center justify-between pt-1 border-t border-[#222D25]">
            <span>Facts: {knowledgeBase.totalStoredFacts}</span>
            <span className="text-[#22C55E]">Inferred: {knowledgeBase.totalInferredConclusions}</span>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#111713] border-r border-[#222D25] flex flex-col h-full">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#222D25]">
              <BrandLogo />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-[#A3A3A3] hover:text-[#F5F5F5] hover:bg-[#1D2820]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileNavOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-8 border-b border-[#222D25] bg-[#0B0F0C]/95 backdrop-blur-xs sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1 rounded-lg text-[#A3A3A3] hover:text-[#F5F5F5] hover:bg-[#1D2820]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#A3A3A3] hidden sm:inline whitespace-nowrap">
                Knowledge Base
              </span>
              <span className="text-[#4B5E50] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#F5F5F5] truncate">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!user && (
              <button
                type="button"
                onClick={() => void signInCloud()}
                className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#151C17] hover:bg-[#1D2820] text-[#F5F5F5] border border-[#2A372D] transition-colors whitespace-nowrap shrink-0"
              >
                <Cloud className="w-3.5 h-3.5 text-[#22C55E]" />
                Sign In with Google
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/add-member')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Member
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
