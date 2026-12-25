import React from 'react';

export const Footer = ({ extraBottomPadding = false }) => {
  return (
    <footer
      className={`relative z-20 bg-dark-surface/90 text-dark-on-surface-variant border-t border-dark-outline ${
        extraBottomPadding ? 'pt-gutter-lg pb-20' : 'py-gutter-lg'
      }`}
    >
      <div className="max-w-[1360px] mx-auto px-gutter-md md:px-gutter-xl flex flex-col sm:flex-row items-center justify-between gap-gutter-sm font-mono text-label-mono">
        <span>Built by UNITx</span>
        <span>For authorised investigative use</span>
      </div>
    </footer>
  );
};

export default Footer;
