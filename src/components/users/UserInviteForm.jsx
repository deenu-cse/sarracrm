"use client";
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Mail, Send, UserPlus } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useUI } from '@/contexts/UIContext';
import { ActionButton, Field, Notice, inputClass } from '@/components/projects/create/parts';
import { DEPARTMENTS } from '@/constants/departments';
import { DISTRICTS } from '@/constants/districts';
import { fetchDepartments } from '@/lib/projectApi';
import { inviteUser } from '@/lib/userApi';
import { ACCOUNT_TYPES, addModeFor, addableTypes, keeperLabel, lockedDistrictOf, needsDepartment, needsDistrict } from '@/lib/accountRules';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIERS = ['PIA', 'District', 'SARRA HQ', 'M&E'];

/**
 * Add a login (rules in lib/accountRules, enforced by the backend):
 *   HQ Administrator   any login, added at once
 *   HQ Approver        District Approver, HQ Maker / Checker and M&E logins, added at once
 *   District Approver  District Maker / Checker and PIA logins of its district, added at once
 *   HQ / District Maker  requests a login; it goes to that login's approver
 */
export function UserInviteForm({ listHref }) {
  const router = useRouter();
  const { user } = useAuth();
  const { addToast } = useUI();
  const types = useMemo(() => addableTypes(user), [user]);
  const lockedDistrict = lockedDistrictOf(user);
  const [departments, setDepartments] = useState(DEPARTMENTS);
  const [form, setForm] = useState({ name: '', email: '', designation: '', phone: '', employeeId: '', type: '', district: '', department: '' });
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Departments come from the master list projects use, so a PIA account's department always matches a project department.
  useEffect(() => {
    fetchDepartments().then((list) => { if (list.length) setDepartments(list.map((department) => department.name)); }).catch(() => {});
  }, []);
  useEffect(() => {
    if (lockedDistrict) setForm((current) => ({ ...current, district: lockedDistrict }));
    if (types.length && !form.type) setForm((current) => ({ ...current, type: types[0].key }));
  }, [lockedDistrict, types.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const type = ACCOUNT_TYPES.find((item) => item.key === form.type) || null;
  const district = needsDistrict(type) ? form.district : '';
  const mode = addModeFor(user, type, district || null);
  const approver = type ? keeperLabel(type, district) : '';

  const errors = {
    name: form.name.trim() ? '' : 'Enter the full name.',
    email: EMAIL.test(form.email.trim()) ? '' : 'Enter a valid email address.',
    type: type ? '' : 'Choose the login type.',
    district: needsDistrict(type) && !form.district ? 'Choose the district.' : '',
    department: needsDepartment(type) && !form.department ? 'Choose the department.' : '',
  };
  const invalid = Object.values(errors).some(Boolean) || !mode;

  const submit = async (event) => {
    event.preventDefault();
    setAttempted(true);
    if (invalid || busy) return;
    setBusy(true);
    setError('');
    try {
      const { message } = await inviteUser({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        role: type.role,
        workflowRole: type.workflowRole,
        ...(needsDistrict(type) && { district: form.district }),
        ...(needsDepartment(type) && { department: form.department }),
        ...(form.designation.trim() && { designation: form.designation.trim() }),
        ...(form.phone.trim() && { phone: form.phone.trim() }),
        ...(form.employeeId.trim() && { employeeId: form.employeeId.trim() }),
      });
      addToast(message, 'success');
      router.push(listHref);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  if (!user) return null;
  if (!types.length) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <Notice tone="warning" title="You cannot add users.">
          PIA and District Maker / Checker logins are added by the District Approver; District Approver, HQ Maker and HQ Checker logins by the HQ Approver; any login by the HQ Administrator. The HQ Maker and District Makers can request a login.
        </Notice>
        <Link href={listHref} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to users</Link>
      </div>
    );
  }

  const fieldError = (key) => (attempted ? errors[key] : '');
  const anyDirect = types.some((item) => addModeFor(user, item, lockedDistrict) === 'direct');

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16 sm:p-6">
      <Link href={listHref} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Users</Link>
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy/10 text-navy" aria-hidden="true"><UserPlus className="h-5 w-5" /></span>
        <div>
          <h1 className="text-3xl font-extrabold text-navy">{anyDirect ? 'Add User' : 'Request Account'}</h1>
          <p className="text-sm text-slate-500">{lockedDistrict ? `${lockedDistrict} District SARRA Centre and its PIAs.` : 'SARRA HQ, District SARRA Centres, PIAs and M&E.'}</p>
        </div>
      </div>

      <form onSubmit={submit} noValidate className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="space-y-5 px-6 py-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="user-type" label="Login type" required error={fieldError('type')}>
              <select id="user-type" value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value, department: '' }))} className={inputClass(Boolean(fieldError('type')))}>
                <option value="" disabled>Choose</option>
                {TIERS.map((tier) => {
                  const options = types.filter((item) => item.tier === tier);
                  return options.length ? (
                    <optgroup key={tier} label={tier}>
                      {options.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                    </optgroup>
                  ) : null;
                })}
              </select>
            </Field>
            {needsDistrict(type) && (
              <Field id="user-district" label="District" required error={fieldError('district')}>
                <select id="user-district" value={form.district} disabled={Boolean(lockedDistrict)} onChange={(event) => set('district', event.target.value)} className={inputClass(Boolean(fieldError('district')))}>
                  <option value="" disabled>Choose</option>
                  {DISTRICTS.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </Field>
            )}
            {needsDepartment(type) && (
              <Field id="user-department" label="Department (PIA)" required error={fieldError('department')}>
                <select id="user-department" value={form.department} onChange={(event) => set('department', event.target.value)} className={inputClass(Boolean(fieldError('department')))}>
                  <option value="" disabled>Choose</option>
                  {departments.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </Field>
            )}
          </div>

          {type && (
            <div className={`flex gap-3 rounded-lg border px-4 py-3 text-sm ${mode === 'direct' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : mode === 'request' ? 'border-sky-200 bg-sky-50 text-sky-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`} role="status">
              <Mail className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
              <p>
                {mode === 'direct' && 'Added at once: an invitation with a one-time code is emailed and the user sets their own password.'}
                {mode === 'request' && `The request goes to ${approver}. The invitation is emailed only after it is approved.`}
                {!mode && `You cannot add this login. ${approver.charAt(0).toUpperCase()}${approver.slice(1)} adds it.`}
              </p>
            </div>
          )}

          <div className="grid gap-5 border-t border-slate-100 pt-5 sm:grid-cols-2">
            <Field id="user-name" label="Full name" required error={fieldError('name')}>
              <input id="user-name" value={form.name} onChange={(event) => set('name', event.target.value)} maxLength={100} className={inputClass(Boolean(fieldError('name')))} />
            </Field>
            <Field id="user-email" label="Email address" required error={fieldError('email')}>
              <input id="user-email" type="email" value={form.email} onChange={(event) => set('email', event.target.value)} maxLength={120} className={inputClass(Boolean(fieldError('email')))} />
            </Field>
            <Field id="user-designation" label="Designation" optional hint="Shown with the user's name in the audit trail and on reports.">
              <input id="user-designation" value={form.designation} onChange={(event) => set('designation', event.target.value)} maxLength={80} placeholder="e.g. Assistant Engineer" className={inputClass(false)} />
            </Field>
            <Field id="user-phone" label="Mobile" optional>
              <input id="user-phone" type="tel" value={form.phone} onChange={(event) => set('phone', event.target.value)} maxLength={15} className={inputClass(false)} />
            </Field>
            <Field id="user-employee" label="Employee ID" optional>
              <input id="user-employee" value={form.employeeId} onChange={(event) => set('employeeId', event.target.value)} maxLength={30} className={inputClass(false)} />
            </Field>
          </div>

          {error && <Notice tone="error">{error}</Notice>}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 rounded-b-xl border-t border-slate-100 bg-slate-50/60 px-6 py-4">
          {attempted && invalid && <p role="alert" className="text-sm font-medium text-red-700">{mode ? 'Correct the highlighted fields.' : 'Choose a login type you can add.'}</p>}
          <ActionButton variant="secondary" onClick={() => router.push(listHref)} disabled={busy}>Cancel</ActionButton>
          <ActionButton type="submit" icon={Send} loading={busy}>{mode === 'request' ? 'Submit for Approval' : 'Add & Send Invitation'}</ActionButton>
        </div>
      </form>
    </div>
  );
}
