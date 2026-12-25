import React from 'react';
import { useCaseFlow } from '../../context/CaseFlowContext';
import { BrandShieldIcon } from '../shell/BrandMark';

export const LoadingScreen = () => {
  const { loadingProgress, loadingStepText, phase } = useCaseFlow();

  if (phase !== 'loading') return null;

  const pct = Math.max(12, Math.min(100, Math.round(loadingProgress || 12)));

  return (
    <div
      id="loading-overlay"
      className="fixed inset-0 z-50 bg-dark-surface/95 backdrop-blur-md text-dark-on-surface flex flex-col items-center justify-center px-6"
      role="dialog"
      aria-modal="true"
      aria-label="Analysing case files"
    >
      <div className="w-full max-w-sm glass-panel rounded-sm p-gutter-xl flex flex-col items-center gap-gutter-lg">
        <BrandShieldIcon className="w-12 h-12 text-dark-on-surface" />
        <div className="w-full h-1.5 bg-dark-surface border border-dark-outline overflow-hidden">
          <div
            id="loading-bar"
            className="h-full bg-saffron transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p
          id="loading-status"
          className="font-mono text-data-mono text-dark-on-surface-variant tabular-nums text-center"
        >
          {loadingStepText || 'Reading documents...'}
        </p>
      </div>
    </div>
  );
};

export default LoadingScreen;
