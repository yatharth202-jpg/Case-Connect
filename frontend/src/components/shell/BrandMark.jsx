import React from 'react';

export function BrandShieldIcon({ className = 'w-7 h-7 text-dark-on-surface shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M16 3L5 7.5v8.2c0 6.8 4.7 12.6 11 14.3 6.3-1.7 11-7.5 11-14.3V7.5L16 3z"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <line x1="11" y1="13" x2="21" y2="13" stroke="currentColor" strokeWidth="1.3" />
      <line x1="11" y1="13" x2="16" y2="21" stroke="currentColor" strokeWidth="1.3" />
      <line x1="21" y1="13" x2="16" y2="21" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="11" cy="13" r="2" fill="#D9962B" />
      <circle cx="21" cy="13" r="2" fill="currentColor" />
      <circle cx="16" cy="21" r="2" fill="currentColor" />
    </svg>
  );
}

export function EntitySilhouette({ className = 'w-12 h-12 text-dark-on-surface-variant', label = 'Lead entity silhouette' }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="currentColor" role="img" aria-label={label}>
      <circle cx="32" cy="22" r="10" />
      <path d="M14 54c0-9.9 8.1-16 18-16s18 6.1 18 16v2H14v-2z" />
    </svg>
  );
}

export default BrandShieldIcon;
