"use client";
import React, { useEffect, useState } from 'react';
import { KeyRound, Save, UserRound } from 'lucide-react';
import { patch } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { Dialog } from '@/components/ui/Dialog';
import { ActionButton, Field, Notice, inputClass } from '@/components/projects/create/parts';
import { roleLabelOf } from '@/constants/roles';

const phoneOk = (value) => !String(value).trim() || /^(\+?91|0)?[6-9]\d{9}$/.test(String(value).replace(/[\s-]/g, ''));

function Read({ label, value, note }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-slate-900">{value || '—'}</p>
      {note && <p className="text-xs text-slate-500">{note}</p>}
    </div>
  );
}

/**
 * The signed-in user's profile. Mobile, designation and employee ID can be updated; the name,
 * email, role, district and department are set by the account's approver or the HQ Administrator.
 * The password can be changed here too.
 */
export function ProfileDialog({ open, onClose }) {
  const { user, getMe, logout } = useAuth();
  const [form, setForm] = useState({ phone: '', designation: '', employeeId: '' });
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState({ tone: '', text: '' });

  useEffect(() => {
    if (!open || !user) return;
    setForm({ phone: user.phone || '', designation: user.designation || '', employeeId: user.employeeId || '' });
    setPw({ current: '', next: '', confirm: '' });
    setMessage({ tone: '', text: '' });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) return null;
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const phoneError = phoneOk(form.phone) ? '' : 'Enter a valid 10-digit mobile number.';
  const pwError = pw.next && (pw.next.length < 8 ? 'At least 8 characters.' : pw.next !== pw.confirm ? 'The new passwords do not match.' : '');

  const save = async () => {
    if (phoneError) return;
    setBusy('profile');
    setMessage({ tone: '', text: '' });
    const res = await patch('/auth/profile', { phone: form.phone.trim(), designation: form.designation.trim(), employeeId: form.employeeId.trim() });
    setBusy('');
    if (res?.success) {
      await getMe();
      setMessage({ tone: 'success', text: 'Your profile has been updated.' });
    } else {
      setMessage({ tone: 'error', text: res?.message || 'The profile could not be saved.' });
    }
  };

  const changePassword = async () => {
    if (!pw.current || !pw.next || pwError) { setMessage({ tone: 'error', text: pwError || 'Enter your current and new password.' }); return; }
    setBusy('password');
    setMessage({ tone: '', text: '' });
    const res = await patch('/auth/change-password', { currentPassword: pw.current, newPassword: pw.next });
    setBusy('');
    if (res?.success) {
      setMessage({ tone: 'success', text: 'Password changed. Please sign in again with the new password.' });
      setTimeout(() => logout(), 1800);
    } else {
      setMessage({ tone: 'error', text: res?.message || 'The password could not be changed.' });
    }
  };

  return (
    <Dialog open={open} onClose={busy ? () => {} : onClose} size="lg" title="My Profile" description={roleLabelOf(user)}
      footer={<ActionButton variant="secondary" onClick={onClose} disabled={Boolean(busy)}>Close</ActionButton>}>
      <div className="space-y-6">
        <section className="flex items-start gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-saffron text-lg font-bold text-white" aria-hidden="true"><UserRound className="h-6 w-6" /></span>
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            <Read label="Name" value={user.name} note="The name can be changed only by the HQ Administrator." />
            <Read label="Email (sign-in)" value={user.email} />
            <Read label="Role" value={roleLabelOf(user)} />
            {(user.district || user.department) && <Read label="District / Department" value={[user.district, user.departmentOther || user.department].filter(Boolean).join(' · ')} />}
          </div>
        </section>

        {message.text && <Notice tone={message.tone === 'success' ? 'success' : 'error'}>{message.text}</Notice>}

        <section aria-label="Update profile">
          <h3 className="mb-3 text-base font-extrabold text-navy">Update details</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="profile-phone" label="Mobile" error={phoneError}>
              <input id="profile-phone" type="tel" value={form.phone} onChange={(event) => set('phone', event.target.value)} maxLength={15} className={inputClass(Boolean(phoneError))} />
            </Field>
            <Field id="profile-designation" label="Designation">
              <input id="profile-designation" value={form.designation} onChange={(event) => set('designation', event.target.value)} maxLength={80} className={inputClass(false)} />
            </Field>
            <Field id="profile-employee" label="Employee ID">
              <input id="profile-employee" value={form.employeeId} onChange={(event) => set('employeeId', event.target.value)} maxLength={30} className={inputClass(false)} />
            </Field>
          </div>
          <div className="mt-3 flex justify-end">
            <ActionButton icon={Save} loading={busy === 'profile'} onClick={save}>Save Profile</ActionButton>
          </div>
        </section>

        <section aria-label="Change password" className="border-t border-slate-100 pt-5">
          <h3 className="mb-3 text-base font-extrabold text-navy">Change password</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="profile-pw-current" label="Current password">
              <input id="profile-pw-current" type="password" autoComplete="current-password" value={pw.current} onChange={(event) => setPw((c) => ({ ...c, current: event.target.value }))} className={inputClass(false)} />
            </Field>
            <Field id="profile-pw-new" label="New password" error={pw.next && pw.next.length < 8 ? 'At least 8 characters.' : ''}>
              <input id="profile-pw-new" type="password" autoComplete="new-password" value={pw.next} onChange={(event) => setPw((c) => ({ ...c, next: event.target.value }))} className={inputClass(false)} />
            </Field>
            <Field id="profile-pw-confirm" label="Confirm new password" error={pw.confirm && pw.next !== pw.confirm ? 'The new passwords do not match.' : ''}>
              <input id="profile-pw-confirm" type="password" autoComplete="new-password" value={pw.confirm} onChange={(event) => setPw((c) => ({ ...c, confirm: event.target.value }))} className={inputClass(false)} />
            </Field>
          </div>
          <div className="mt-3 flex justify-end">
            <ActionButton variant="secondary" icon={KeyRound} loading={busy === 'password'} onClick={changePassword}>Change Password</ActionButton>
          </div>
        </section>
      </div>
    </Dialog>
  );
}
