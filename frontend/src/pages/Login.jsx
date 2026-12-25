import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCaseFlow } from '../context/CaseFlowContext';
import { BrandShieldIcon } from '../components/shell/BrandMark';

const ALLOWED_EXTENSIONS = new Set([
  'pdf',
  'xlsx',
  'xls',
  'csv',
  'png',
  'jpg',
  'jpeg',
  'mp3',
  'wav',
  'm4a',
]);

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, quickLogin, isAuthenticated, user } = useAuth();
  const {
    fileQueue,
    error: flowError,
    addFiles,
    removeFile,
    startDynamicAnalysis,
    loadSampleHawalaCase,
  } = useCaseFlow();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [roleLoading, setRoleLoading] = useState(null);
  const [demoLoading, setDemoLoading] = useState(false);

  const [fileError, setFileError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);
  const uploadSectionRef = useRef(null);

  useEffect(() => {
    document.title = 'Investigator Login — Case Connect AI';
  }, []);

  useEffect(() => {
    if (location.hash === '#upload' && uploadSectionRef.current) {
      uploadSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [location.hash]);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const handleFiles = (files) => {
    setFileError('');
    if (!files || files.length === 0) return;

    const validFiles = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        setFileError(
          `Unsupported file type: ${f.name}. Use PDF, Excel, CSV, image, or audio.`
        );
        continue;
      }
      validFiles.push(f);
    }

    if (validFiles.length > 0) {
      addFiles(validFiles);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setLoginError('Invalid official email/badge ID or password. Verify credentials and retry.');
      return;
    }

    setLoginError('');
    setLoginLoading(true);
    try {
      await login(username.trim(), password);
      if (fileQueue.length > 0) {
        const cid = await startDynamicAnalysis();
        if (cid) navigate(`/cases/${cid}`);
      } else {
        navigate('/cases');
      }
    } catch (err) {
      setLoginError(
        err.response?.data?.detail ||
          'Invalid official email/badge ID or password. Verify credentials and retry.'
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleQuickRole = async (roleName) => {
    setRoleLoading(roleName);
    setLoginError('');
    try {
      await quickLogin(roleName);
      navigate('/cases');
    } catch {
      setLoginError('Could not establish officer session. Verify backend status.');
    } finally {
      setRoleLoading(null);
    }
  };

  const handleDemoTrigger = async () => {
    if (demoLoading) return;
    setDemoLoading(true);
    setLoginError('');
    try {
      const cid = await loadSampleHawalaCase();
      navigate(`/cases/${cid || 'hawala_redsand_case'}`);
    } finally {
      setDemoLoading(false);
    }
  };

  const handleAnalyseFiles = async () => {
    const cid = await startDynamicAnalysis();
    if (cid) {
      navigate(`/cases/${cid}`);
    }
  };

  return (
    <div className="min-h-screen flex-1 grid grid-cols-1 lg:grid-cols-2 relative z-10">
      {/* Left 50% (Dark Glass Auth & Upload) */}
      <main className="px-gutter-lg md:px-14 py-10 flex flex-col justify-between gap-gutter-xl">
        {/* Top Brand + Back Row */}
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Go back"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-dark-surface/60 border border-dark-outline font-mono text-label-mono text-dark-on-surface hover:border-saffron transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>BACK</span>
            </button>

            <Link
              to="/"
              className="inline-flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron rounded-sm"
            >
              <BrandShieldIcon className="w-7 h-7 text-dark-on-surface shrink-0" />
              <span className="font-title text-title-md text-dark-on-surface">
                Case Connect AI
              </span>
            </Link>
          </div>

          <span className="font-mono text-label-mono uppercase text-saffron">
            PORTAL ACCESS
          </span>
        </div>

        {/* Center Auth & Upload Glass Card */}
        <div className="w-full max-w-md mx-auto glass-panel rounded-sm p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-dark-on-surface">
                Investigator Login
              </h1>
              {isAuthenticated && user?.username && (
                <span className="px-2 py-0.5 rounded-sm bg-ok/20 border border-ok text-ok font-mono text-[11px] uppercase">
                  ACTIVE: {user.username}
                </span>
              )}
            </div>
            <p className="text-body-sm text-dark-on-surface-variant mt-1">
              Sign in with department credentials or open the bundled demo dossier.
            </p>
          </div>

          {loginError && (
            <div
              id="login-error"
              role="alert"
              className="px-3 py-2.5 rounded border border-risk bg-risk/20 text-dark-on-surface text-body-sm"
            >
              {loginError}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="flex flex-col gap-gutter-md" noValidate>
            <label className="flex flex-col gap-gutter-xs">
              <span className="text-label-lg text-dark-on-surface">
                Official Email / Badge ID
              </span>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="insp.sharma@police.gov.in"
                className="w-full px-3 py-2.5 rounded-md bg-dark-surface/80 border border-dark-outline text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/30"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="text-label-lg text-dark-on-surface">Password</span>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-3 pr-10 py-2.5 rounded-md bg-dark-surface/80 border border-dark-outline text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/30"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-dark-on-surface-variant hover:text-dark-on-surface p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
              <button
                type="submit"
                disabled={loginLoading}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded bg-primary text-on-primary border border-primary text-label-lg transition-colors duration-state-change ease-state-change hover:bg-saffron hover:text-on-saffron hover:border-saffron focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron disabled:opacity-40"
              >
                {loginLoading && (
                  <span
                    className="w-4 h-4 border-2 border-on-primary border-t-transparent rounded-sm animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>{loginLoading ? 'Authenticating...' : 'Login'}</span>
              </button>

              <button
                type="button"
                onClick={handleDemoTrigger}
                disabled={demoLoading}
                className="w-full inline-flex items-center justify-center px-gutter-lg py-2.5 rounded bg-dark-surface/60 text-dark-on-surface border border-dark-outline text-label-lg transition-colors duration-state-change ease-state-change hover:border-saffron focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron disabled:opacity-50"
              >
                <span>{demoLoading ? 'Preparing Demo Dossier...' : 'Try Demo Case (no login)'}</span>
              </button>
            </div>

            {/* 1-Click Role Switcher for Authorized Personnel */}
            <div className="flex items-center justify-between gap-2 pt-1 font-mono text-[11px]">
              <span className="text-dark-on-surface-variant uppercase">Quick Role:</span>
              <div className="flex items-center gap-1.5">
                {[
                  { role: 'investigator', label: 'Investigator' },
                  { role: 'admin', label: 'Admin' },
                  { role: 'viewer', label: 'Viewer' },
                ].map((item) => (
                  <button
                    key={item.role}
                    type="button"
                    disabled={roleLoading === item.role}
                    onClick={() => handleQuickRole(item.role)}
                    className="px-2 py-1 rounded-sm bg-dark-surface/80 border border-dark-outline text-dark-on-surface-variant hover:text-saffron hover:border-saffron transition-colors"
                  >
                    {roleLoading === item.role ? '...' : item.label}
                  </button>
                ))}
              </div>
            </div>
          </form>

          {/* Evidence File Upload Dropzone */}
          <section
            id="upload"
            ref={uploadSectionRef}
            className="pt-gutter-md border-t border-dark-outline flex flex-col gap-gutter-sm"
          >
            <div
              role="button"
              tabIndex={0}
              aria-label="Upload case file drop zone"
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer?.files) handleFiles(e.dataTransfer.files);
              }}
              className={`border border-dashed rounded bg-dark-surface/50 px-gutter-lg py-gutter-lg text-center cursor-pointer transition-colors duration-state-change hover:border-saffron hover:bg-dark-surface/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron ${
                dragOver ? 'border-saffron bg-dark-surface/80' : 'border-node'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.mp3,.wav,.m4a"
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <p className="text-label-lg text-dark-on-surface">Upload case file</p>
              <p className="text-body-sm text-dark-on-surface-variant mt-1">
                FIR, CDR and bank statements supported
              </p>
              <span className="inline-block mt-2 font-mono text-[11px] uppercase text-dark-on-surface-variant">
                PDF · EXCEL · CSV · IMAGES · AUDIO
              </span>
            </div>

            {(fileError || flowError) && (
              <div
                role="alert"
                className="px-3 py-2 rounded border border-risk bg-risk/20 text-dark-on-surface text-body-sm"
              >
                {fileError || flowError}
              </div>
            )}

            {fileQueue.length > 0 && (
              <>
                <ul className="flex flex-col gap-1.5">
                  {fileQueue.map((item, idx) => (
                    <li
                      key={`${item.name}-${idx}`}
                      className="flex items-center justify-between px-3 py-2 border border-dark-outline rounded-sm bg-dark-surface/70 text-body-sm"
                    >
                      <span className="font-mono text-data-mono truncate">
                        {item.name}{' '}
                        <span className="text-dark-on-surface-variant">({item.size})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        className="font-mono text-label-mono text-saffron hover:underline ml-3 shrink-0"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={handleAnalyseFiles}
                  className="w-full py-2.5 rounded bg-saffron text-on-saffron font-medium text-label-lg hover:opacity-90 transition-opacity duration-state-change"
                >
                  Analyse Selected Files ({fileQueue.length})
                </button>
              </>
            )}
          </section>
        </div>

        {/* Bottom Footer */}
        <footer className="flex items-center justify-between font-mono text-label-mono text-dark-on-surface-variant pt-gutter-md border-t border-dark-outline">
          <span>Built by UNITx</span>
          <span>For authorised investigative use</span>
        </footer>
      </main>

      {/* Right 50% (Dark Glass Network Preview + Supported Formats) */}
      <aside className="hidden lg:flex border-l border-dark-outline p-14 flex-col justify-between items-center relative overflow-hidden">
        <div className="w-full glass-panel rounded-sm px-4 py-3 flex justify-between items-center font-mono text-label-mono text-dark-on-surface-variant">
          <span>ENTITY LINKAGE ENGINE</span>
          <span className="text-saffron tabular-nums">15 NODES · 18 EDGES</span>
        </div>

        <div className="w-full max-w-lg glass-panel rounded-sm p-gutter-lg flex items-center justify-center">
          <svg
            className="w-full h-[380px]"
            viewBox="0 0 460 360"
            fill="none"
            role="img"
            aria-label="Network graph illustration"
          >
            <g stroke="#27415C" strokeWidth="1">
              <line x1="230" y1="180" x2="120" y2="110" />
              <line x1="230" y1="180" x2="340" y2="115" />
              <line x1="230" y1="180" x2="140" y2="260" />
              <line x1="230" y1="180" x2="320" y2="255" />
              <line x1="120" y1="110" x2="65" y2="165" />
              <line x1="120" y1="110" x2="165" y2="55" />
              <line x1="340" y1="115" x2="395" y2="175" />
              <line x1="340" y1="115" x2="295" y2="55" />
              <line x1="140" y1="260" x2="75" y2="295" />
              <line x1="140" y1="260" x2="215" y2="305" />
              <line x1="320" y1="255" x2="385" y2="290" />
              <line x1="320" y1="255" x2="250" y2="305" />
              <line x1="165" y1="55" x2="295" y2="55" />
              <line x1="65" y1="165" x2="75" y2="295" />
              <line x1="395" y1="175" x2="385" y2="290" />
            </g>
            <g className="node-drift">
              <circle cx="230" cy="180" r="14" fill="#4F7CAC" stroke="#D9962B" strokeWidth="2" />
              <circle cx="120" cy="110" r="10" fill="#4F7CAC" />
              <circle cx="340" cy="115" r="10" fill="#4F7CAC" />
              <circle cx="140" cy="260" r="9" fill="#6E94BC" />
              <circle cx="320" cy="255" r="9" fill="#6E94BC" />
              <rect x="59" y="159" width="12" height="12" rx="2" fill="#6E94BC" />
              <rect x="389" y="169" width="12" height="12" rx="2" fill="#6E94BC" />
              <polygon points="165,46 173,55 165,64 157,55" fill="#3C6591" />
              <polygon points="295,46 303,55 295,64 287,55" fill="#3C6591" />
              <circle cx="75" cy="295" r="7" fill="#3C6591" />
              <circle cx="215" cy="305" r="7" fill="#4F7CAC" />
              <circle cx="385" cy="290" r="7" fill="#3C6591" />
              <circle cx="250" cy="305" r="7" fill="#6E94BC" />
            </g>
          </svg>
        </div>

        <div className="w-full glass-panel rounded-sm px-4 py-3 text-center">
          <p className="font-mono text-data-mono text-dark-on-surface-variant">
            Cross-references FIR narratives, CDR towers, and bank ledgers into one verifiable graph.
          </p>
        </div>
      </aside>
    </div>
  );
}
