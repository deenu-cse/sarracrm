"use client";
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { get } from '@/lib/api';

/**
 * Picture captcha (served by the backend, /auth/captcha). Each picture can be answered once:
 * call `refresh()` after every attempt, right or wrong.
 */
export function useCaptcha() {
  const [box, setBox] = useState({ token: '', image: '', loading: true, error: '' });
  const refresh = useCallback(async () => {
    setBox((current) => ({ ...current, loading: true, error: '' }));
    const res = await get('/auth/captcha');
    if (res?.success && res.data?.svg) {
      setBox({ token: res.data.token, image: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(res.data.svg)}`, loading: false, error: '' });
    } else {
      setBox({ token: '', image: '', loading: false, error: 'The picture could not be loaded.' });
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  return { ...box, refresh };
}

/** The picture, a "new picture" button and the answer box. */
export function CaptchaField({ captcha, value, onChange, error, id = 'captcha', dark = false }) {
  return (
    <div>
      <label htmlFor={id} className={`mb-1.5 block text-sm font-semibold ${dark ? 'text-slate-200' : 'text-slate-700'}`}>Type the characters in the picture <span className="text-red-600" aria-hidden="true">*</span></label>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex h-[52px] w-[160px] items-center justify-center overflow-hidden rounded-lg border border-slate-300 bg-slate-50">
          {captcha.image
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={captcha.image} alt="Captcha: type the characters shown" width={160} height={52} className="select-none" draggable={false} />
            : <span className="px-2 text-center text-xs text-slate-500">{captcha.loading ? 'Loading…' : captcha.error}</span>}
        </div>
        <button type="button" onClick={captcha.refresh} disabled={captcha.loading} aria-label="Load a new picture" title="New picture"
          className="rounded-lg border border-slate-300 bg-white p-3 text-slate-600 transition-colors hover:bg-slate-50 hover:text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${captcha.loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
        <input id={id} value={value} onChange={(event) => onChange(event.target.value)} maxLength={10} autoComplete="off" autoCapitalize="off" spellCheck={false}
          aria-invalid={Boolean(error) || undefined} aria-describedby={error ? `${id}-error` : undefined}
          className={`min-w-[8rem] flex-1 rounded-lg border bg-slate-50 px-3.5 py-3 text-base tracking-widest text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-navy/20 ${error ? 'border-red-400' : 'border-slate-300 focus:border-navy'}`} />
      </div>
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-medium text-red-700">{error}</p>}
    </div>
  );
}
