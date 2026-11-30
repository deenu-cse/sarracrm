"use client";
import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import axiosInstance from '@/lib/axiosInstance';
import { request } from '@/lib/projectApi';
import { Dialog } from '@/components/ui/Dialog';
import { ActionButton, FieldError, Notice, Skeleton, inputClass } from '@/components/projects/create/parts';

const enc = encodeURIComponent;
const KINDS = {
  // Project MPR: activities with physical and financial progress.
  project: {
    load: (id) => request(() => axiosInstance.get(`/project-mprs/${enc(id)}/correction`), 'Unable to load the report figures. Please try again.'),
    save: (id, reason, rows, remarks) => request(() => axiosInstance.patch(`/project-mprs/${enc(id)}/admin-correct`, {
      reason, remarks, entries: rows.map((row) => ({ activityCode: row.code, physicalCurrent: num(row.physical), financialCurrentLakh: num(row.money) })),
    }), 'The correction could not be saved. Please try again.'),
    rows: (form) => (form.activities || []).map((a) => ({
      code: a.activityCode, name: a.activityName, unit: a.unit, hasPhysical: a.hasPhysical, allowsDecimal: a.allowsDecimal,
      physicalTarget: a.physicalTarget, physicalPrevious: a.physicalPrevious, moneyTarget: a.financialTargetLakh, moneyPrevious: a.financialPreviousLakh,
      physical: String(a.physicalCurrent ?? 0), money: String(a.financialCurrentLakh ?? 0),
    })),
    title: (form) => `${form.mprNo} · ${form.department} · ${form.period}`,
    moneyLabel: 'Expenditure',
  },
  // Head 56: allocated lines with physical progress and expenditure.
  head56: {
    load: (id) => request(() => axiosInstance.get(`/head56/reports/${enc(id)}/correction`), 'Unable to load the report figures. Please try again.'),
    save: (id, reason, rows, remarks) => request(() => axiosInstance.patch(`/head56/reports/${enc(id)}/admin-correct`, {
      reason, remarks, lines: rows.map((row) => ({ code: row.code, physicalCurrent: num(row.physical), expenditureCurrentLakh: num(row.money), remarks: row.remarks || '' })),
    }), 'The correction could not be saved. Please try again.'),
    rows: (form) => (form.rows || []).map((r) => ({
      code: r.code, name: `${r.code} ${r.name}`, unit: r.unit, hasPhysical: r.hasPhysical, allowsDecimal: r.allowsDecimal,
      physicalTarget: r.physicalTarget, physicalPrevious: r.physicalPrevious, moneyTarget: r.sarraShareLakh, moneyPrevious: r.expenditurePreviousLakh,
      physical: String(r.physicalCurrent ?? 0), money: String(r.expenditureCurrentLakh ?? 0), remarks: r.remarks || '',
    })),
    title: (form) => `${form.mprNo} · ${form.unitName} · ${form.period?.label || ''}`,
    moneyLabel: 'Expenditure (SARRA share)',
  },
};

const num = (value) => {
  const n = Number(String(value ?? '').replace(/,/g, '').trim() || 0);
  return Number.isFinite(n) ? n : NaN;
};
const fmt = (value, decimals = 2) => Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: decimals });
const over = (previous, current, target) => target > 0 && Math.round((Number(previous) + current) * 1e5) > Math.round(Number(target) * 1e5);

/**
 * HQ Administrator: correct this month's figures of a filed report (project MPR or
 * Head 56) at any stage. The status and approval chain stay; the reason is recorded.
 */
export function AdminCorrectionDialog({ kind, id, open, onClose, onDone }) {
  const config = KINDS[kind];
  const [box, setBox] = useState({ loading: true, error: '', form: null });
  const [rows, setRows] = useState([]);
  const [remarks, setRemarks] = useState('');
  const [reason, setReason] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!open) return;
    setBox({ loading: true, error: '', form: null });
    setReason(''); setAttempted(false); setSaveError('');
    config.load(id)
      .then((form) => { setBox({ loading: false, error: '', form }); setRows(config.rows(form)); setRemarks(form.remarks || ''); })
      .catch((err) => setBox({ loading: false, error: err.message, form: null }));
  }, [open, id]); // eslint-disable-line react-hooks/exhaustive-deps

  const setCell = (index, key, value) => setRows((current) => current.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  const reasonError = reason.trim().length < 10 ? 'Give the reason for the correction (at least 10 characters).' : '';
  const numberError = rows.some((row) => Number.isNaN(num(row.physical)) || Number.isNaN(num(row.money)) || num(row.physical) < 0 || num(row.money) < 0);
  const overTarget = rows.filter((row) => (row.hasPhysical && over(row.physicalPrevious, num(row.physical), row.physicalTarget)) || over(row.moneyPrevious, num(row.money), row.moneyTarget));

  const save = async () => {
    setAttempted(true);
    if (reasonError || numberError || busy) return;
    setBusy(true);
    setSaveError('');
    try {
      await config.save(id, reason.trim(), rows, remarks);
      onDone?.();
    } catch (err) {
      setSaveError(err.message);
      setBusy(false);
      return;
    }
    setBusy(false);
  };

  const form = box.form;
  return (
    <Dialog
      open={open}
      onClose={busy ? () => {} : onClose}
      size="xl"
      title="Correct figures (HQ Administrator)"
      description={form ? config.title(form) : 'Loading the report…'}
      footer={(
        <>
          <ActionButton variant="secondary" onClick={onClose} disabled={busy}>Cancel</ActionButton>
          <ActionButton icon={ShieldCheck} loading={busy} onClick={save} disabled={!form}>Save Correction</ActionButton>
        </>
      )}
    >
      {box.loading && <div className="space-y-2" role="status" aria-label="Loading">{[0, 1, 2].map((n) => <Skeleton key={n} className="h-10" />)}</div>}
      {box.error && <Notice tone="error">{box.error}</Notice>}
      {form && (
        <div className="space-y-4">
          <Notice tone="info">
            The report keeps its status ({form.statusLabel}) and its place in the approval chain. The correction and your reason are recorded in its history and the audit log, and its Maker is notified.
            {form.laterReports?.length > 0 && <> Later months of this department ({form.laterReports.map((r) => r.period).join(', ')}) are recalculated; the correction is refused if one of them would go past its target.</>}
          </Notice>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-[760px] w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-3 py-2">Activity</th>
                  <th scope="col" className="px-3 py-2 text-right">Physical target</th>
                  <th scope="col" className="px-3 py-2 text-right">Before this month</th>
                  <th scope="col" className="px-3 py-2">This month</th>
                  <th scope="col" className="px-3 py-2 text-right">{config.moneyLabel} limit (₹ lakh)</th>
                  <th scope="col" className="px-3 py-2 text-right">Before this month</th>
                  <th scope="col" className="px-3 py-2">This month (₹ lakh)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, index) => {
                  const physicalOver = row.hasPhysical && over(row.physicalPrevious, num(row.physical), row.physicalTarget);
                  const moneyOver = over(row.moneyPrevious, num(row.money), row.moneyTarget);
                  return (
                    <tr key={row.code} className="align-top">
                      <th scope="row" className="px-3 py-2 text-left font-semibold text-slate-800">{row.name}{row.unit && <span className="block text-xs font-normal text-slate-500">{row.unit}</span>}</th>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-700">{row.hasPhysical ? fmt(row.physicalTarget, 3) : '—'}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-700">{row.hasPhysical ? fmt(row.physicalPrevious, 3) : '—'}</td>
                      <td className="px-3 py-2">
                        {row.hasPhysical ? (
                          <input aria-label={`${row.name}: physical progress this month`} inputMode="decimal" value={row.physical} onChange={(event) => setCell(index, 'physical', event.target.value)} className={`${inputClass(physicalOver)} w-28 text-right tabular-nums`} />
                        ) : <span className="text-xs text-slate-400">No physical measure</span>}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-700">{fmt(row.moneyTarget, 5)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-700">{fmt(row.moneyPrevious, 5)}</td>
                      <td className="px-3 py-2">
                        <input aria-label={`${row.name}: expenditure this month in lakh`} inputMode="decimal" value={row.money} onChange={(event) => setCell(index, 'money', event.target.value)} className={`${inputClass(moneyOver)} w-28 text-right tabular-nums`} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {overTarget.length > 0 && <Notice tone="warning">{overTarget.map((row) => row.name).join(', ')}: the total would go past the target or limit. The correction will be refused unless the figures stay within it.</Notice>}
          {attempted && numberError && <Notice tone="error">Enter numbers of 0 or more in every box.</Notice>}
          <div>
            <label htmlFor="correction-remarks" className="mb-1.5 block text-sm font-semibold text-slate-700">Report remarks</label>
            <textarea id="correction-remarks" rows={2} maxLength={1000} value={remarks} onChange={(event) => setRemarks(event.target.value)} className={`${inputClass(false)} resize-none`} />
          </div>
          <div>
            <label htmlFor="correction-reason" className="mb-1.5 block text-sm font-semibold text-slate-700">Reason for the correction <span className="text-red-600" aria-hidden="true">*</span></label>
            <textarea id="correction-reason" rows={2} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="For example: expenditure entered in rupees instead of lakh; corrected as per the bill of 12 Nov 2026" aria-invalid={Boolean(attempted && reasonError) || undefined} className={`${inputClass(Boolean(attempted && reasonError))} resize-none`} />
            <FieldError id="correction-reason-error" message={attempted ? reasonError : ''} />
          </div>
          {saveError && <Notice tone="error">{saveError}</Notice>}
        </div>
      )}
    </Dialog>
  );
}
