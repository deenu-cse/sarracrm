"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, MailCheck, UserPlus } from 'lucide-react';
import { post } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { DEPARTMENTS } from '@/constants/departments';
import { DISTRICTS } from '@/constants/districts';
import { REGISTRABLE, keeperLabel, needsDepartment, needsDistrict } from '@/lib/accountRules';
import { CaptchaField, useCaptcha } from '@/components/auth/Captcha';
import { BrandLogos } from '@/components/brand/BrandLogos';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTHER = 'Other Department/Organization';
const TIERS = ['PIA', 'District', 'SARRA HQ', 'M&E'];
const input = 'w-full rounded-lg border bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus:bg-white focus:outline-none focus:ring-2 focus:ring-navy/20 disabled:cursor-not-allowed disabled:opacity-60';
const border = (bad) => (bad ? 'border-red-400 focus:border-red-500' : 'border-slate-300 focus:border-navy');
const phoneOk = (value) => /^(\+?91|0)?[6-9]\d{9}$/.test(String(value).replace(/[\s-]/g, ''));
const RESET_CODES = ['OTP_EXPIRED', 'OTP_MISMATCH', 'OTP_LOCKED', 'OTP_USED', 'OTP_REQUIRED'];

function Field({ id, label, required, error, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-slate-700">{label}{required && <span className="ml-0.5 text-red-600" aria-hidden="true">*</span>}</label>
      {children}
      {error ? <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-medium text-red-700">{error}</p> : hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

const messageOf = (res, fallback) => {
  const details = [res?.errors, res?.data].find(Array.isArray);
  return [res?.message || fallback, details?.length ? details.join('. ') : ''].filter(Boolean).join(': ');
};

/**
 * Public registration: details, picture captcha, codes sent to the email (and the mobile, when
 * SMS is set up), a declaration, then submit. The account waits for its approver (District
 * Approver for PIA and District Maker / Checker, HQ Approver for District Approver and HQ
 * Maker / Checker, HQ Administrator for HQ Approver) and signs in only after approval.
 */
export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', designation: '', employeeId: '', type: 'PIA_MAKER', district: '', department: '', departmentOther: '', password: '', confirm: '' });
  const [otherBox, setOtherBox] = useState(false);
  const [show, setShow] = useState(false);
  const [declared, setDeclared] = useState(false);
  const captcha = useCaptcha();
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [codes, setCodes] = useState(null); // { challengeId, phoneRequired, email, phone }
  const [otp, setOtp] = useState({ email: '', phone: '' });
  const [wait, setWait] = useState(0);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const type = REGISTRABLE.find((item) => item.key === form.type);
  const other = needsDepartment(type) && (otherBox || form.department === OTHER);
  const approver = keeperLabel(type, needsDistrict(type) ? form.district : '');
  // Codes belong to the email and mobile they were sent to.
  const codesValid = codes && codes.email === form.email.trim().toLowerCase() && codes.phone === form.phone.trim();

  const errors = {
    name: form.name.trim().length >= 2 ? '' : 'Enter your full name.',
    email: EMAIL.test(form.email.trim()) ? '' : 'Enter a valid email address.',
    phone: phoneOk(form.phone) ? '' : 'Enter a valid 10-digit mobile number.',
    type: type ? '' : 'Choose your role.',
    district: needsDistrict(type) && !form.district ? 'Choose your district.' : '',
    department: needsDepartment(type) && !other && !form.department ? 'Choose your department.' : '',
    departmentOther: other && form.departmentOther.trim().length < 2 ? 'Write the name of your department or organisation.' : '',
    password: form.password.length < 8 ? 'At least 8 characters.' : !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password) ? 'Use at least one letter and one number.' : '',
    confirm: form.confirm === form.password ? '' : 'The passwords do not match.',
    codes: !codesValid ? 'Send the verification code and enter it.' : '',
    emailOtp: codesValid && !/^\d{6}$/.test(otp.email.trim()) ? 'Enter the 6-digit code sent to your email.' : '',
    phoneOtp: codesValid && codes.phoneRequired && !/^\d{6}$/.test(otp.phone.trim()) ? 'Enter the 6-digit code sent to your mobile.' : '',
    declared: declared ? '' : 'Confirm that all the information is correct.',
  };
  const invalid = Object.values(errors).some(Boolean);
  const err = (key) => (attempted ? errors[key] : '');

  const sendCodes = async () => {
    setSendError('');
    if (errors.email || errors.phone) { setAttempted(true); setSendError('Enter a valid email address and mobile number first.'); return; }
    if (!captchaAnswer.trim()) { setSendError('Type the characters shown in the picture.'); return; }
    setSending(true);
    const res = await post('/auth/register/otp', { name: form.name.trim(), email: form.email.trim().toLowerCase(), phone: form.phone.trim(), captchaToken: captcha.token, captchaAnswer: captchaAnswer.trim() });
    setSending(false);
    setCaptchaAnswer('');
    captcha.refresh();
    if (res?.success) {
      setCodes({ challengeId: res.data.challengeId, phoneRequired: res.data.phoneRequired, email: form.email.trim().toLowerCase(), phone: form.phone.trim(), message: res.message });
      setOtp({ email: '', phone: '' });
      setWait(res.data.resendAfterSeconds || 60);
    } else {
      setSendError(messageOf(res, 'The codes could not be sent.'));
      if (typeof res?.data?.wait === 'number') setWait(res.data.wait);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setAttempted(true);
    if (invalid || busy) return;
    setBusy(true);
    setError('');
    const res = await post('/auth/register', {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      password: form.password,
      role: type.role,
      workflowRole: type.workflowRole,
      ...(needsDistrict(type) && { district: form.district }),
      ...(needsDepartment(type) && { department: other ? OTHER : form.department }),
      ...(other && { departmentOther: form.departmentOther.trim() }),
      ...(form.designation.trim() && { designation: form.designation.trim() }),
      ...(form.employeeId.trim() && { employeeId: form.employeeId.trim() }),
      challengeId: codes.challengeId,
      emailOtp: otp.email.trim(),
      ...(codes.phoneRequired && { phoneOtp: otp.phone.trim() }),
      declaration: true,
    });
    setBusy(false);
    if (res?.success) {
      setDone({ approver: res.data?.approver || approver });
      return;
    }
    if (RESET_CODES.includes(res?.data?.code || res?.errorCode)) setCodes(null);
    setError(messageOf(res, 'Registration failed. Please try again.'));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy via-[#0d4a76] to-[#0a3d62] px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <BrandLogos size="sm" className="mb-5" />
        <div className="mb-6 flex items-center gap-3 text-white">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20" aria-hidden="true"><UserPlus className="h-6 w-6" /></span>
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-blue-200">SARRA MIS-MPR Portal · Government of Uttarakhand</p>
            <h1 className="text-3xl font-extrabold">Register for an account</h1>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-xl sm:p-8">
          {done ? (
            <div className="text-center" role="status">
              <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" aria-hidden="true" />
              <h2 className="mt-3 text-2xl font-extrabold text-navy">Registration received</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">It goes to <strong>{done.approver}</strong>. You can sign in with your email and the password you chose once it is approved.</p>
              <Link href="/login" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-light focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/50">Go to sign in</Link>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-5">
              {error && (
                <div className="flex items-start gap-3 rounded-r-md border-l-4 border-red-500 bg-red-50 p-3.5" role="alert">
                  <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-500" aria-hidden="true" />
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="reg-type" label="I am registering as" required error={err('type')}>
                  <select id="reg-type" value={form.type} onChange={(event) => { setForm((current) => ({ ...current, type: event.target.value, department: '', departmentOther: '' })); setOtherBox(false); }} className={`${input} ${border(err('type'))}`}>
                    {TIERS.map((tier) => (
                      <optgroup key={tier} label={tier}>
                        {REGISTRABLE.filter((item) => item.tier === tier).map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </Field>
                {needsDistrict(type) && (
                  <Field id="reg-district" label="District" required error={err('district')}>
                    <select id="reg-district" value={form.district} onChange={(event) => set('district', event.target.value)} className={`${input} ${border(err('district'))}`}>
                      <option value="" disabled>Choose</option>
                      {DISTRICTS.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </Field>
                )}
                {needsDepartment(type) && (
                  <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
                    <Field id="reg-department" label="Department (PIA)" required error={err('department')}>
                      <select id="reg-department" value={other ? OTHER : form.department} disabled={otherBox} onChange={(event) => set('department', event.target.value)} className={`${input} ${border(err('department'))}`}>
                        <option value="" disabled>Choose</option>
                        {DEPARTMENTS.map((name) => <option key={name} value={name}>{name}</option>)}
                      </select>
                      <label className="mt-2 flex items-center gap-2 text-sm text-slate-700">
                        <input type="checkbox" checked={otherBox} onChange={(event) => setOtherBox(event.target.checked)} className="h-4 w-4 rounded border-slate-300 text-navy focus:ring-navy/40" />
                        My department is not in the list — I will write its name
                      </label>
                    </Field>
                    {other && (
                      <Field id="reg-department-other" label="Name of your department / organisation" required error={err('departmentOther')}>
                        <input id="reg-department-other" value={form.departmentOther} onChange={(event) => set('departmentOther', event.target.value)} maxLength={120} placeholder="e.g. Watershed Management Directorate" className={`${input} ${border(err('departmentOther'))}`} />
                      </Field>
                    )}
                  </div>
                )}
              </div>
              <p className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm text-sky-900">Your registration goes to <strong>{approver}</strong>. You can sign in once it is approved.</p>

              <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                <Field id="reg-name" label="Full name" required error={err('name')}>
                  <input id="reg-name" value={form.name} onChange={(event) => set('name', event.target.value)} maxLength={100} autoComplete="name" className={`${input} ${border(err('name'))}`} />
                </Field>
                <Field id="reg-designation" label="Designation" hint="e.g. Assistant Engineer, Range Officer">
                  <input id="reg-designation" value={form.designation} onChange={(event) => set('designation', event.target.value)} maxLength={80} className={`${input} ${border(false)}`} />
                </Field>
                <Field id="reg-email" label="Email address" required error={err('email')}>
                  <input id="reg-email" type="email" value={form.email} onChange={(event) => set('email', event.target.value)} maxLength={120} autoComplete="email" className={`${input} ${border(err('email'))}`} />
                </Field>
                <Field id="reg-phone" label="Mobile number" required error={err('phone')}>
                  <input id="reg-phone" type="tel" value={form.phone} onChange={(event) => set('phone', event.target.value)} maxLength={15} autoComplete="tel" placeholder="10-digit mobile number" className={`${input} ${border(err('phone'))}`} />
                </Field>
                <Field id="reg-employee" label="Employee ID">
                  <input id="reg-employee" value={form.employeeId} onChange={(event) => set('employeeId', event.target.value)} maxLength={30} className={`${input} ${border(false)}`} />
                </Field>
              </div>

              <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                <Field id="reg-password" label="Password" required error={err('password')} hint="At least 8 characters, with a letter and a number.">
                  <div className="relative">
                    <input id="reg-password" type={show ? 'text' : 'password'} value={form.password} onChange={(event) => set('password', event.target.value)} maxLength={128} autoComplete="new-password" className={`${input} ${border(err('password'))} pr-10`} />
                    <button type="button" onClick={() => setShow((value) => !value)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                  </div>
                </Field>
                <Field id="reg-confirm" label="Confirm password" required error={err('confirm')}>
                  <input id="reg-confirm" type={show ? 'text' : 'password'} value={form.confirm} onChange={(event) => set('confirm', event.target.value)} maxLength={128} autoComplete="new-password" className={`${input} ${border(err('confirm'))}`} />
                </Field>
              </div>

              <section className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4" aria-label="Verify your email and mobile">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-navy"><MailCheck className="h-5 w-5" aria-hidden="true" /> Verify your email and mobile</h2>
                <CaptchaField captcha={captcha} value={captchaAnswer} onChange={setCaptchaAnswer} id="reg-captcha" />
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="secondary" onClick={sendCodes} loading={sending} disabled={wait > 0}>
                    {wait > 0 ? `Send again in ${wait}s` : codesValid ? 'Send new codes' : 'Send verification code'}
                  </Button>
                  {codesValid && <p className="text-sm font-medium text-emerald-700" role="status">{codes.message}</p>}
                </div>
                {sendError && <p role="alert" className="text-sm font-medium text-red-700">{sendError}</p>}
                {attempted && errors.codes && !sendError && <p role="alert" className="text-sm font-medium text-red-700">{errors.codes}</p>}
                {codesValid && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="reg-email-otp" label="Code sent to your email" required error={err('emailOtp')}>
                      <input id="reg-email-otp" inputMode="numeric" value={otp.email} onChange={(event) => setOtp((current) => ({ ...current, email: event.target.value.replace(/\D/g, '').slice(0, 6) }))} autoComplete="one-time-code" className={`${input} ${border(err('emailOtp'))} tracking-[0.4em]`} />
                    </Field>
                    {codes.phoneRequired ? (
                      <Field id="reg-phone-otp" label="Code sent to your mobile" required error={err('phoneOtp')}>
                        <input id="reg-phone-otp" inputMode="numeric" value={otp.phone} onChange={(event) => setOtp((current) => ({ ...current, phone: event.target.value.replace(/\D/g, '').slice(0, 6) }))} autoComplete="one-time-code" className={`${input} ${border(err('phoneOtp'))} tracking-[0.4em]`} />
                      </Field>
                    ) : <p className="self-end text-xs text-slate-500">Your mobile number will be checked by the approver.</p>}
                  </div>
                )}
              </section>

              <label className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${err('declared') ? 'border-red-300 bg-red-50' : 'border-slate-200'}`}>
                <input type="checkbox" checked={declared} onChange={(event) => setDeclared(event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-navy focus:ring-navy/40" aria-describedby={err('declared') ? 'reg-declared-error' : undefined} />
                <span className="text-slate-700">I confirm that <strong>all the information given above is correct</strong>, and that I am an officer of the department or organisation I have named.</span>
              </label>
              {err('declared') && <p id="reg-declared-error" role="alert" className="-mt-3 text-xs font-medium text-red-700">{err('declared')}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                <Link href="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to sign in</Link>
                <Button type="submit" variant="primary" size="lg" loading={busy}>Submit Registration</Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
