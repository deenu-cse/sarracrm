"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, UserPlus } from 'lucide-react';
import { post } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { DEPARTMENTS } from '@/constants/departments';
import { DISTRICTS } from '@/constants/districts';
import { REGISTRABLE, keeperLabel, needsDepartment, needsDistrict } from '@/lib/accountRules';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIERS = ['PIA', 'District', 'SARRA HQ', 'M&E'];
const input = 'w-full rounded-lg border bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus:bg-white focus:outline-none focus:ring-2 focus:ring-navy/20';
const border = (bad) => (bad ? 'border-red-400 focus:border-red-500' : 'border-slate-300 focus:border-navy');

function Field({ id, label, required, error, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-slate-700">{label}{required && <span className="ml-0.5 text-red-600" aria-hidden="true">*</span>}</label>
      {children}
      {error ? <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-medium text-red-700">{error}</p> : hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

/**
 * Public registration. The account waits for its approver (District Approver for PIA and
 * District Maker / Checker logins, HQ Approver for District Approver and HQ Maker / Checker,
 * HQ Administrator for HQ Approver) and can sign in only after it is approved.
 */
export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', designation: '', employeeId: '', type: 'PIA_MAKER', district: '', department: '', password: '', confirm: '' });
  const [show, setShow] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const type = REGISTRABLE.find((item) => item.key === form.type);
  const approver = keeperLabel(type, needsDistrict(type) ? form.district : '');
  const errors = {
    name: form.name.trim().length >= 2 ? '' : 'Enter your full name.',
    email: EMAIL.test(form.email.trim()) ? '' : 'Enter a valid email address.',
    type: type ? '' : 'Choose your role.',
    district: needsDistrict(type) && !form.district ? 'Choose your district.' : '',
    department: needsDepartment(type) && !form.department ? 'Choose your department.' : '',
    password: form.password.length < 8 ? 'At least 8 characters.' : !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password) ? 'Use at least one letter and one number.' : '',
    confirm: form.confirm === form.password ? '' : 'The passwords do not match.',
  };
  const invalid = Object.values(errors).some(Boolean);
  const err = (key) => (attempted ? errors[key] : '');

  const submit = async (event) => {
    event.preventDefault();
    setAttempted(true);
    if (invalid || busy) return;
    setBusy(true);
    setError('');
    const res = await post('/auth/register', {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      password: form.password,
      role: type.role,
      workflowRole: type.workflowRole,
      ...(needsDistrict(type) && { district: form.district }),
      ...(needsDepartment(type) && { department: form.department }),
      ...(form.phone.trim() && { phone: form.phone.trim() }),
      ...(form.designation.trim() && { designation: form.designation.trim() }),
      ...(form.employeeId.trim() && { employeeId: form.employeeId.trim() }),
    });
    setBusy(false);
    if (res?.success) {
      setDone({ message: res.message, approver: res.data?.approver || approver });
      return;
    }
    const details = [res?.errors, res?.data].find(Array.isArray);
    setError([res?.message || 'Registration failed. Please try again.', details?.length ? details.join('. ') : ''].filter(Boolean).join(': '));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy via-[#0d4a76] to-[#0a3d62] px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center gap-3 text-white">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20" aria-hidden="true"><UserPlus className="h-6 w-6" /></span>
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-blue-200">SARRA MIS · Government of Uttarakhand</p>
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
                  <select id="reg-type" value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value, department: '' }))} className={`${input} ${border(err('type'))}`}>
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
                  <Field id="reg-department" label="Department (PIA)" required error={err('department')}>
                    <select id="reg-department" value={form.department} onChange={(event) => set('department', event.target.value)} className={`${input} ${border(err('department'))}`}>
                      <option value="" disabled>Choose</option>
                      {DEPARTMENTS.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </Field>
                )}
              </div>
              <p className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm text-sky-900">Your registration goes to <strong>{approver}</strong>. You can sign in once it is approved.</p>

              <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                <Field id="reg-name" label="Full name" required error={err('name')}>
                  <input id="reg-name" value={form.name} onChange={(event) => set('name', event.target.value)} maxLength={100} autoComplete="name" className={`${input} ${border(err('name'))}`} />
                </Field>
                <Field id="reg-email" label="Email address" required error={err('email')}>
                  <input id="reg-email" type="email" value={form.email} onChange={(event) => set('email', event.target.value)} maxLength={120} autoComplete="email" className={`${input} ${border(err('email'))}`} />
                </Field>
                <Field id="reg-phone" label="Mobile">
                  <input id="reg-phone" type="tel" value={form.phone} onChange={(event) => set('phone', event.target.value)} maxLength={15} autoComplete="tel" className={`${input} ${border(false)}`} />
                </Field>
                <Field id="reg-designation" label="Designation" hint="e.g. Assistant Engineer, Range Officer">
                  <input id="reg-designation" value={form.designation} onChange={(event) => set('designation', event.target.value)} maxLength={80} className={`${input} ${border(false)}`} />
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
