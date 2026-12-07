"use client";
import React, { useEffect, useRef, useState } from 'react';

/**
 * Official logos, served from /public/logos. Put the files there with these names (PNG, about
 * 250-300 px high and small in bytes; they are shown at most 72 px high):
 *   public/logos/sarra.png         SARRA
 *   public/logos/wmd.png           Watershed Management Directorate, Uttarakhand
 *   public/logos/uttarakhand.png   Government of Uttarakhand
 * A logo whose file is missing is simply left out (the SARRA one falls back to `fallback`).
 */
export const LOGOS = {
  uttarakhand: { src: '/logos/uttarakhand.png', alt: 'Government of Uttarakhand' },
  sarra: { src: '/logos/sarra.png', alt: 'SARRA' },
  wmd: { src: '/logos/wmd.png', alt: 'Watershed Management Directorate, Uttarakhand' },
};

export function Logo({ name, className = '', fallback = null }) {
  const ref = useRef(null);
  const [state, setState] = useState('loading'); // loading | loaded | failed
  // An image that loaded or failed before the page became interactive fires no event again.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete) setState(img.naturalWidth > 0 ? 'loaded' : 'failed');
  }, []);
  if (state === 'failed') return fallback;
  return (
    <>
      {state === 'loading' && fallback}
      {/* Hidden until it has loaded, so a missing file never shows as a broken picture. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={ref} src={LOGOS[name].src} alt={LOGOS[name].alt} className={`${className} ${state === 'loaded' ? '' : 'hidden'}`} onLoad={() => setState('loaded')} onError={() => setState('failed')} />
    </>
  );
}

/**
 * Government of Uttarakhand, SARRA and WMD logos side by side, each on a white tile of one
 * fixed height (the width follows each logo's shape).
 */
export function BrandLogos({ size = 'md', className = '', sarraFallback = null }) {
  const tile = size === 'sm' ? 'h-12 max-w-[7rem] p-1' : 'h-[4.5rem] max-w-[10rem] p-1.5';
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      {['uttarakhand', 'sarra', 'wmd'].map((name) => (
        <Logo
          key={name}
          name={name}
          className={`${tile} w-auto rounded-xl bg-white object-contain shadow-md`}
          fallback={name === 'sarra' ? sarraFallback : null}
        />
      ))}
    </div>
  );
}
