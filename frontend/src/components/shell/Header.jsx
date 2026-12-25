import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Menu, X, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCaseFlow } from '../../context/CaseFlowContext';
import { BrandShieldIcon } from './BrandMark';

export const Header = ({
  subtitle = null,
  showBack = true,
  isLanding = false,
  onOpenDemo = null,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { activeCaseId, recentCases } = useCaseFlow();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const latestCaseId = activeCaseId || recentCases?.[0]?.id || 'hawala_redsand_case';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header
      id="top-bar"
      className="sticky top-0 left-0 right-0 z-50 bg-dark-surface/85 backdrop-blur-md border-b-2 border-saffron"
    >
      <div className="max-w-[1360px] mx-auto px-gutter-md md:px-gutter-xl h-16 flex items-center justify-between gap-gutter-sm">
        {/* Left: Back + Brand + Context Badge */}
        <div className="flex items-center gap-gutter-sm md:gap-gutter-md min-w-0">
          {showBack && location.pathname !== '/' && (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Go back"
              title="Back"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-dark-surface/60 border border-dark-outline font-mono text-label-mono text-dark-on-surface hover:border-saffron transition-colors duration-state-change shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">BACK</span>
            </button>
          )}

          <Link
            to="/"
            id="brand-home"
            className="flex items-center gap-gutter-sm shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron rounded-sm"
          >
            <BrandShieldIcon className="w-6 h-6 md:w-7 md:h-7 shrink-0 text-dark-on-surface" />
            <span className="font-title text-title-md tracking-tight text-dark-on-surface">
              Case Connect AI
            </span>
          </Link>

          {subtitle && (
            <>
              <span
                className="hidden sm:inline-block h-4 border-l border-dark-outline"
                aria-hidden="true"
              />
              <span className="hidden sm:inline-block font-mono text-data-mono text-saffron truncate tabular-nums max-w-[340px]">
                {subtitle}
              </span>
            </>
          )}
        </div>

        {/* Center Nav for Landing Page */}
        {isLanding && (
          <nav aria-label="Primary" className="hidden md:flex items-center gap-gutter-xl">
            <a
              href="#overview"
              className="text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface transition-colors duration-state-change"
            >
              Overview
            </a>
            <a
              href="#network-graph"
              className="text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface transition-colors duration-state-change"
            >
              Graph
            </a>
            <button
              type="button"
              onClick={onOpenDemo || (() => navigate(`/cases/${latestCaseId}`))}
              className="text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface transition-colors duration-state-change"
            >
              Demo
            </button>
            <Link
              to="/cases"
              className="text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface transition-colors duration-state-change"
            >
              Cases
            </Link>
            <a
              href="#about"
              className="text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface transition-colors duration-state-change"
            >
              About
            </a>
          </nav>
        )}

        {/* Right Actions */}
        <div className="flex items-center gap-gutter-xs md:gap-gutter-sm shrink-0">
          {isLanding ? (
            <>
              <Link
                to="/login"
                className="inline-flex items-center justify-center px-gutter-lg py-2 rounded bg-primary text-on-primary border border-primary text-label-lg transition-colors duration-state-change ease-state-change hover:bg-saffron hover:text-on-saffron hover:border-saffron focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron"
              >
                <span>{isAuthenticated && user?.username ? 'Portal' : 'Login'}</span>
              </Link>
              <button
                type="button"
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="md:hidden p-2 rounded border border-dark-outline text-dark-on-surface hover:border-saffron"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </>
          ) : (
            <nav className="flex items-center gap-gutter-xs md:gap-gutter-sm shrink-0">
              <Link
                to="/login#upload"
                className="hidden sm:inline-flex px-3 py-1.5 rounded bg-dark-surface/60 border border-dark-outline text-label-lg text-dark-on-surface hover:border-saffron transition-colors duration-state-change"
              >
                Upload New Evidence
              </Link>

              {location.pathname === '/cases' ? (
                <Link
                  to={`/cases/${latestCaseId}`}
                  className="px-3 py-1.5 rounded bg-primary text-on-primary border border-primary text-label-lg hover:bg-saffron hover:text-on-saffron hover:border-saffron transition-colors duration-state-change"
                >
                  Active Dossier
                </Link>
              ) : (
                <Link
                  to="/cases"
                  className="px-3 py-1.5 rounded bg-primary text-on-primary border border-primary text-label-lg hover:bg-saffron hover:text-on-saffron hover:border-saffron transition-colors duration-state-change"
                >
                  Saved Cases
                </Link>
              )}

              {isAdmin && location.pathname !== '/audit' && (
                <Link
                  to="/audit"
                  className="hidden lg:inline-flex px-3 py-1.5 rounded bg-dark-surface/60 border border-dark-outline text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface hover:border-saffron transition-colors duration-state-change"
                >
                  Audit Trail
                </Link>
              )}

              {isAuthenticated && (
                <button
                  type="button"
                  onClick={handleLogout}
                  title={`Signed in as ${user?.username || 'officer'} — Sign out`}
                  aria-label="Sign out"
                  className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-dark-surface/60 border border-dark-outline text-dark-on-surface-variant hover:text-saffron hover:border-saffron transition-colors duration-state-change font-mono text-label-mono"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="sm:hidden p-2 rounded border border-dark-outline text-dark-on-surface hover:border-saffron"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </nav>
          )}
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-dark-outline bg-dark-surface/95 backdrop-blur-md px-gutter-md py-gutter-md flex flex-col gap-gutter-sm">
          {isLanding ? (
            <>
              <a
                href="#overview"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface"
              >
                Overview
              </a>
              <a
                href="#network-graph"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface"
              >
                Graph
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onOpenDemo) onOpenDemo();
                  else navigate(`/cases/${latestCaseId}`);
                }}
                className="py-1.5 text-left text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface"
              >
                Demo
              </button>
              <Link
                to="/cases"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface"
              >
                Saved Cases
              </Link>
              <a
                href="#about"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface"
              >
                About
              </a>
            </>
          ) : (
            <>
              <Link
                to="/login#upload"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 text-label-lg text-dark-on-surface"
              >
                Upload New Evidence
              </Link>
              <Link
                to="/cases"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 text-label-lg text-dark-on-surface"
              >
                Saved Cases
              </Link>
              {isAdmin && (
                <Link
                  to="/audit"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-1.5 text-label-lg text-dark-on-surface"
                >
                  Audit Trail
                </Link>
              )}
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="py-1.5 text-left font-mono text-label-mono text-saffron"
                >
                  Sign Out ({user?.username || 'Officer'})
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* 2px Saffron Scroll Progress Strip (for Landing Page GSAP scrub or idle) */}
      {isLanding && (
        <div
          id="scroll-progress"
          className="h-0.5 w-full bg-saffron origin-left scale-x-0"
          aria-hidden="true"
        />
      )}
    </header>
  );
};

export default Header;
