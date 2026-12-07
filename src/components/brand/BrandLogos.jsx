"use client";
import React, { useEffect, useRef, useState } from 'react';

/**
 * Official logos, served from /public/logos. Put the files there with these names (PNG with a
 * transparent background, about 256 px high):
 *   public/logos/sarra.png         SARRA
 *   public/logos/wmd.png           WMD
 *   public/logos/uttarakhand.png   Government of Uttarakhand
 * A logo whose file is missing is simply left out (the SARRA one falls back to `fallback`).
 */
export const LOGOS = {
  uttarakhand: { src: '/logos/uttarakhand.png', alt: 'Government of Uttarakhand' },
  sarra: { src: '/logos/sarra.png', alt: 'SARRA' },
  wmd: { src: '/logos/wmd.jpg', alt: 'WMD' },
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

/** Government of Uttarakhand, SARRA and WMD logos side by side, each on a white tile. */
export function BrandLogos({ size = 'md', className = '', sarraFallback = null }) {
  const tile = size === 'sm' ? 'h-10 p-1' : 'h-16 p-1.5';
  const img = 'h-full w-auto object-contain';
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      {['uttarakhand', 'sarra', 'wmd'].map((name) => (
        <Logo
          key={name}
          name={name}
          className={`${tile} ${img} rounded-xl bg-white shadow-md`}
          fallback={name === 'sarra' ? sarraFallback : null}
        />
      ))}
    </div>
  );
}
