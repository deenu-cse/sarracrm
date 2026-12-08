"use client";
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Building2, Download, FileSpreadsheet, Landmark, MapPinned, PieChart as PieIcon } from 'lucide-react';
import { DataTable, Panel } from '@/components/analytics/AnalyticsParts';
import { MoneyUnitToggle } from '@/components/ui/MoneyUnitToggle';
import { ActionButton, Notice, RetryButton, Skeleton } from '@/components/projects/create/parts';
import { formatFigure, unitCaption, useMoneyUnit } from '@/lib/moneyUnit';
import {
  downloadDepartmentReport, downloadDistrictReport, downloadMprMaster, downloadShareReport,
  fetchDepartmentReport, fetchDistrictReport, fetchMprMaster, fetchShareReport,
} from '@/lib/hqReportsApi';

const fyStartOf = (date = new Date()) => (date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1);
const fyLabel = (start) => `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
const YEARS = [0, 1, 2].map((i) => fyLabel(fyStartOf() - i));

const VIEWS = [
  { id: 'mpr-master', label: 'MPR Master Sheet', icon: FileSpreadsheet },
  { id: 'departments', label: 'Department-wise', icon: Building2 },
  { id: 'districts', label: 'District-wise', icon: MapPinned },
  { id: 'shares', label: 'SARRA & Department Share', icon: PieIcon },
];

const select = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/20';

function useReport(fetcher, params) {
  const key = JSON.stringify(params);
  const [box, setBox] = useState({ loading: true, error: '', data: null });
  const load = useCallback(() => {
    setBox((current) => ({ ...current, loading: true, error: '' }));
    fetcher(params).then((data) => setBox({ loading: false, error: '', data })).catch((err) => setBox((current) => ({ ...current, loading: false, error: err.message })));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  return { ...box, reload: load };
}

function DownloadButton({ label = 'Download Excel', run }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <span className="inline-flex flex-col items-end">
      <ActionButton icon={Download} loading={busy} onClick={async () => { setBusy(true); setError(''); try { await run(); } catch (err) { setError(err.message); } setBusy(false); }}>{label}</ActionButton>
      {error && <span role="alert" className="mt-1 text-xs text-red-700">{error}</span>}
    </span>
  );
}

function Loading({ box, children }) {
  if (box.loading && !box.data) return <div className="space-y-3" role="status" aria-label="Loading">{[0, 1, 2].map((n) => <Skeleton key={n} className="h-24" />)}</div>;
  if (box.error && !box.data) return <Notice tone="error" action={<RetryButton onClick={box.reload} />}>{box.error}</Notice>;
  return <div className={box.loading ? 'opacity-60 transition-opacity' : ''}>{children}</div>;
}

const money = (key, label, group, tone) => ({ key, label, money: true, sum: true, group, tone });
const pctCol = (key, label, group, tone, total) => ({ key, label, percent: true, group, tone, total });

// ─── MPR master sheet ────────────────────────────────────────────────────────

function MprMaster() {
  const [fy, setFy] = useState(YEARS[0]);
  const [month, setMonth] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const params = { financialYear: fy, month, verifiedOnly: verifiedOnly ? 'true' : '' };
  const box = useReport(fetchMprMaster, params);
  const d = box.data;
  const m = d?.monthLabel || '';

  const p4Rows = useMemo(() => (d?.prarup4.rows || []).map((r) => ({ name: r.district, h55prev: r.h55.prevFyExp, h55target: r.h55.target, h55prevMonth: r.h55.toPrevMonthExp, h55current: r.h55.currentExp, h55fy: r.h55.totalFyExp, h55pct: r.h55.percent, h55total: r.h55.totalExp, h56prev: r.h56.prevFyExp, h56target: r.h56.target, h56prevMonth: r.h56.toPrevMonthExp, h56current: r.h56.currentExp, h56fy: r.h56.totalFyExp, h56pct: r.h56.percent, h56total: r.h56.totalExp, cumulative: r.cumulative })), [d]);
  const p2Rows = useMemo(() => (d ? [...d.prarup2.rows55, d.prarup2.row56].map((r) => ({ ...r, name: `${r.head} ${r.name}` })) : []), [d]);
  const p56Rows = useMemo(() => (d?.prarup6.overall || []).map((r) => ({ ...r, name: `${r.code} ${r.name}` })), [d]);
  const p55Rows = useMemo(() => (d?.prarup5.all || []).flatMap((section) => section.rows.map((r) => ({ ...r, name: `${r.code} ${r.name}`, head: section.head }))), [d]);

  return (
    <div className="space-y-5">
      <Panel title="MPR Master Sheet" description="All monthly progress reports in one place: Head 55-01 to 55-05 (projects) and Head 56 (HQ, District SARRA Centres and PIAs), in the format of SARRA's MPR master sheet."
        aside={(
          <div className="flex flex-wrap items-end gap-2">
            <DownloadButton label="Download month" run={() => downloadMprMaster({ ...params, month: d?.month || month, scope: 'month' })} />
            <DownloadButton label="Download year to date" run={() => downloadMprMaster({ ...params, month: d?.month || month, scope: 'year' })} />
          </div>
        )}>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-semibold text-slate-700">Financial year{' '}
            <select value={fy} onChange={(event) => { setFy(event.target.value); setMonth(''); }} className={select}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select>
          </label>
          <label className="text-sm font-semibold text-slate-700">Month{' '}
            <select value={month || d?.month || ''} onChange={(event) => setMonth(event.target.value)} className={select}>
              {(d?.months || []).map((option) => <option key={option.index} value={option.name}>{option.label}</option>)}
            </select>
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={verifiedOnly} onChange={(event) => setVerifiedOnly(event.target.checked)} className="h-4 w-4 rounded border-slate-300 text-navy focus:ring-navy/40" />
            Only reports verified by the State
          </label>
          <MoneyUnitToggle compact className="ml-auto" />
        </div>
        <p className="mt-3 text-xs text-slate-500">The download has one sheet per month with Prarup-6 (Head 56 by HQ, district and PIA), Prarup-5 (Head 55 by district), Prarup-4, 3, 2 and 1. Below are the consolidated (overall) figures of {m || 'the month'}.</p>
      </Panel>

      <Loading box={box}>
        {d && (
          <div className="space-y-5">
            <Panel title={`Prarup-4: District-wise consolidated progress (Head 55 + Head 56), ${m}`} padded={false}>
              <DataTable rows={p4Rows} rowKey={(r) => r.name} caption="District consolidated" csvName={`prarup4_${d.financialYear}_${d.month}.csv`} minWidth={1400} pageSize={20}
                columns={[
                  { key: 'name', label: 'District' },
                  money('h55prev', `Up to FY ${d.prevFyLabel}`, 'Head 55', 'blue'), money('h55target', 'Sanctioned target', 'Head 55', 'blue'), money('h55prevMonth', 'Up to previous month', 'Head 55', 'blue'), money('h55current', `In ${m}`, 'Head 55', 'blue'), money('h55fy', `Total FY ${d.financialYear}`, 'Head 55', 'blue'), pctCol('h55pct', '%', 'Head 55', 'blue'), money('h55total', 'Total (Head 55)', 'Head 55', 'blue'),
                  money('h56prev', `Up to FY ${d.prevFyLabel}`, 'Head 56', 'orange'), money('h56target', 'Annual target', 'Head 56', 'orange'), money('h56prevMonth', 'Up to previous month', 'Head 56', 'orange'), money('h56current', `In ${m}`, 'Head 56', 'orange'), money('h56fy', `Total FY ${d.financialYear}`, 'Head 56', 'orange'), pctCol('h56pct', '%', 'Head 56', 'orange'), money('h56total', 'Total (Head 56)', 'Head 56', 'orange'),
                  money('cumulative', 'Cumulative (55 + 56)', 'Total', 'green'),
                ]} />
            </Panel>

            <Panel title={`Prarup-2: Expenditure by head, ${m}`} padded={false}>
              <DataTable rows={p2Rows} rowKey={(r) => r.name} caption="Expenditure by head" csvName={`prarup2_${d.financialYear}_${d.month}.csv`} minWidth={900}
                columns={[{ key: 'name', label: 'Head' }, money('prevFyExp', `Up to FY ${d.prevFyLabel}`, `FY ${d.financialYear}`, 'blue'), money('toPrevMonthExp', 'Up to previous month', `FY ${d.financialYear}`, 'blue'), money('currentExp', `In ${m}`, `FY ${d.financialYear}`, 'blue'), money('totalFyExp', 'Total this year', `FY ${d.financialYear}`, 'blue'), money('cumulativeExp', 'Cumulative', 'Total', 'green')]} />
            </Panel>

            <Panel title={`Prarup-6 (overall): Head 56 non-salary by item, ${m}`} padded={false}>
              <DataTable rows={p56Rows} rowKey={(r) => r.code} caption="Head 56 overall" csvName={`prarup6_overall_${d.financialYear}_${d.month}.csv`} minWidth={1300} pageSize={20}
                columns={[{ key: 'name', label: 'Item' }, { key: 'targetPhysical', label: 'Physical target', align: 'right', group: 'Physical', tone: 'teal' }, { key: 'totalFyPhysical', label: 'Progress this year', align: 'right', group: 'Physical', tone: 'teal' }, { key: 'cumulativePhysical', label: 'Cumulative', align: 'right', group: 'Physical', tone: 'teal' },
                  money('targetDept', 'Target: department share', 'Financial', 'blue'), money('targetSarra', 'Target: SARRA share', 'Financial', 'blue'), money('toPrevMonthExp', 'Up to previous month', 'Financial', 'blue'), money('currentExp', `In ${m}`, 'Financial', 'blue'), money('totalFyExp', 'Total this year', 'Financial', 'blue'), pctCol('expPercent', '%', 'Financial', 'blue'), money('cumulativeExp', 'Cumulative', 'Financial', 'blue')]} />
            </Panel>

            <Panel title={`Prarup-5 (consolidated): Head 55 by activity, ${m}`} description={`Sanctioned projects: ${Object.entries(d.prarup5.projectCounts).map(([code, n]) => `${code}: ${n}`).join(' · ')}`} padded={false}>
              <DataTable rows={p55Rows} rowKey={(r) => r.code} caption="Head 55 consolidated" csvName={`prarup5_all_${d.financialYear}_${d.month}.csv`} minWidth={1300} pageSize={20}
                columns={[{ key: 'name', label: 'Activity' }, { key: 'unit', label: 'Unit' }, { key: 'targetPhysical', label: 'Sanctioned target', align: 'right', group: 'Physical', tone: 'teal' }, { key: 'totalFyPhysical', label: 'Progress this year', align: 'right', group: 'Physical', tone: 'teal' }, { key: 'cumulativePhysical', label: 'Cumulative', align: 'right', group: 'Physical', tone: 'teal' },
                  money('targetDept', 'Target: department share', 'Financial', 'blue'), money('targetSarra', 'Target: SARRA share', 'Financial', 'blue'), money('toPrevMonthExp', 'Up to previous month', 'Financial', 'blue'), money('currentExp', `In ${m}`, 'Financial', 'blue'), money('totalFyExp', 'Total this year', 'Financial', 'blue'), pctCol('expPercent', '%', 'Financial', 'blue'), money('cumulativeExp', 'Cumulative', 'Financial', 'blue')]} />
            </Panel>

            <Panel title={`Prarup-3: Physical progress, ${m}`}>
              <div className="space-y-5">
                {d.prarup3.sections.map((section) => (
                  <div key={section.title}>
                    <p className="mb-2 text-sm font-bold text-navy">{section.title} · {section.projects} sanctioned project{section.projects === 1 ? '' : 's'}</p>
                    <DataTable rows={section.rows} rowKey={(r) => `${r.activity}|${r.unit}`} caption={section.title} minWidth={900} pageSize={25} emptyText="No activity with a physical target."
                      columns={[{ key: 'activity', label: 'Activity' }, { key: 'unit', label: 'Unit' }, { key: 'targetPhysical', label: 'Sanctioned target', align: 'right', group: 'Progress', tone: 'teal' }, { key: 'toPrevMonthPhysical', label: 'Up to previous month', align: 'right', group: 'Progress', tone: 'teal' }, { key: 'currentPhysical', label: `In ${m}`, align: 'right', group: 'Progress', tone: 'teal' }, { key: 'totalFyPhysical', label: 'Total this year', align: 'right', group: 'Progress', tone: 'teal' }, pctCol('percent', '%', 'Progress', 'teal'), { key: 'cumulativePhysical', label: 'Cumulative', align: 'right' }]} />
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        )}
      </Loading>
    </div>
  );
}

// ─── Department-wise ─────────────────────────────────────────────────────────

const flatYears = (row, years) => ({ ...row, ...Object.fromEntries(years.map((y) => [`exp_${y}`, row.expByFy?.[y] || 0])) });

function Departments() {
  const [fy, setFy] = useState(YEARS[0]);
  const box = useReport(fetchDepartmentReport, { financialYear: fy });
  const d = box.data;
  const rows = useMemo(() => (d?.rows || []).map((r) => flatYears({ ...r, name: r.department }, d.years)), [d]);
  return (
    <div className="space-y-5">
      <Panel title="Department-wise budget and expenditure" description="Projects, department share, SARRA share and expenditure of each department (sanctioned projects)."
        aside={<DownloadButton run={() => downloadDepartmentReport({ financialYear: fy })} />}>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-semibold text-slate-700">Up to financial year{' '}
            <select value={fy} onChange={(event) => setFy(event.target.value)} className={select}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select>
          </label>
          <MoneyUnitToggle compact className="ml-auto" />
        </div>
      </Panel>
      <Loading box={box}>
        {d && (
          <Panel title={`Department-wise, up to FY ${d.financialYear}`} padded={false}>
            <DataTable rows={rows} rowKey={(r) => r.name} caption="Departments" csvName={`department_wise_${d.financialYear}.csv`} minWidth={1100}
              columns={[{ key: 'name', label: 'Department' }, { key: 'projects', label: 'Projects', align: 'right', sum: true },
                money('deptShare', 'Department share', 'Sanctioned', 'blue'), money('sarraShare', 'SARRA share', 'Sanctioned', 'blue'), money('total', 'Total', 'Sanctioned', 'blue'),
                ...d.years.map((y) => money(`exp_${y}`, `Expenditure ${y}`, 'Expenditure', 'orange')), money('totalExp', 'Total expenditure', 'Expenditure', 'orange'),
                money('balance', 'Balance', 'Progress', 'green'), pctCol('percent', 'Expenditure %', 'Progress', 'green', () => d.total.percent)]} />
          </Panel>
        )}
      </Loading>
    </div>
  );
}

// ─── District-wise (grouped with district subtotals) ────────────────────────

function Districts({ projectHref }) {
  useMoneyUnit();
  const [fy, setFy] = useState(YEARS[0]);
  const [department, setDepartment] = useState('');
  const box = useReport(fetchDistrictReport, { financialYear: fy, department });
  const d = box.data;
  const fig = (value) => formatFigure(value || 0);
  const cells = (r) => [fig(r.deptShare), fig(r.sarraShare), fig(r.total), ...d.years.map((y) => fig(r.expByFy?.[y])), fig(r.totalExp), fig(r.balance), `${r.percent}%`];
  const th = 'border border-slate-300 px-3 py-2 text-xs font-bold';
  const td = 'border border-slate-200 px-3 py-2 text-[13px]';
  return (
    <div className="space-y-5">
      <Panel title="District-wise budget and expenditure" description="Projects of each district with department share (convergence), SARRA grant and expenditure, with district subtotals."
        aside={<DownloadButton run={() => downloadDistrictReport({ financialYear: fy, department })} />}>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-semibold text-slate-700">Department{' '}
            <select value={department} onChange={(event) => setDepartment(event.target.value)} className={select}>
              <option value="">All departments</option>
              {(d?.departments || []).map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">Up to financial year{' '}
            <select value={fy} onChange={(event) => setFy(event.target.value)} className={select}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select>
          </label>
          <MoneyUnitToggle compact className="ml-auto" />
        </div>
      </Panel>
      <Loading box={box}>
        {d && (
          <Panel title={`District-wise (${d.department || 'all departments'}), up to FY ${d.financialYear}`} description={`Amounts ${unitCaption()}`} padded={false}>
            {d.districts.length === 0 ? <div className="p-5"><Notice tone="info">No sanctioned project for this selection.</Notice></div> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1150px] border-collapse">
                  <thead>
                    <tr className="text-white">
                      <th scope="col" className={`${th} bg-[#1f4e79]`} colSpan={4}>Project</th>
                      <th scope="col" className={`${th} bg-blue-700`} colSpan={3}>Sanctioned</th>
                      <th scope="col" className={`${th} bg-orange-600`} colSpan={d.years.length + 1}>Expenditure</th>
                      <th scope="col" className={`${th} bg-emerald-700`} colSpan={2}>Progress</th>
                    </tr>
                    <tr className="bg-slate-100 text-slate-800">
                      {['S.No.', 'District', 'Project name / area', 'Proponent department', 'Convergence (dept. share)', 'SARRA grant', 'Total', ...d.years.map((y) => `Expenditure ${y}`), 'Cumulative expenditure', 'Balance', 'Expenditure %'].map((label) => <th key={label} scope="col" className={`${th} text-left`}>{label}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {d.districts.map((group) => (
                      <React.Fragment key={group.district}>
                        {group.rows.map((r, i) => (
                          <tr key={`${r.projectId}-${r.department}`} className="hover:bg-slate-50">
                            <td className={`${td} text-right text-slate-500`}>{i + 1}</td>
                            <td className={td}>{group.district}</td>
                            <td className={td}>{projectHref ? <Link href={projectHref(r.projectId)} className="font-semibold text-navy hover:underline">{r.projectName}</Link> : <span className="font-semibold">{r.projectName}</span>}<span className="block font-mono text-[11px] text-slate-500">{r.projectCode}</span></td>
                            <td className={td}>{r.department}</td>
                            {cells(r).map((value, k) => <td key={k} className={`${td} text-right tabular-nums`}>{value}</td>)}
                          </tr>
                        ))}
                        <tr className="bg-amber-100 font-bold">
                          <td className={td} colSpan={4}>District {group.district} ({group.rows.length})</td>
                          {cells(group.subtotal).map((value, k) => <td key={k} className={`${td} text-right tabular-nums`}>{value}</td>)}
                        </tr>
                      </React.Fragment>
                    ))}
                    <tr className="bg-orange-300 font-extrabold">
                      <td className={td} colSpan={4}>Total ({d.total.projects})</td>
                      {cells(d.total).map((value, k) => <td key={k} className={`${td} text-right tabular-nums`}>{value}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        )}
      </Loading>
    </div>
  );
}

// ─── SARRA & department share ────────────────────────────────────────────────

function Shares() {
  const box = useReport(fetchShareReport, {});
  const d = box.data;
  const columns = (first) => [{ key: 'name', label: first }, { key: 'projects', label: 'Projects', align: 'right', sum: true },
    money('deptShare', 'Department share', 'Sanctioned', 'blue'), money('sarraShare', 'SARRA share', 'Sanctioned', 'blue'), money('total', 'Total', 'Sanctioned', 'blue'),
    pctCol('deptPercent', 'Department share %', 'Share', 'green', () => d.total.deptPercent), pctCol('sarraPercent', 'SARRA share %', 'Share', 'green', () => d.total.sarraPercent)];
  return (
    <div className="space-y-5">
      <Panel title="SARRA share and department share" description="How the sanctioned amount of every project is shared between SARRA and the implementing departments."
        aside={<DownloadButton run={() => downloadShareReport({})} />}>
        <div className="flex justify-end"><MoneyUnitToggle compact /></div>
      </Panel>
      <Loading box={box}>
        {d && (
          <div className="space-y-5">
            <Panel title="By department" padded={false}><DataTable rows={d.byDepartment} rowKey={(r) => r.name} caption="By department" csvName="share_by_department.csv" columns={columns('Department')} minWidth={900} /></Panel>
            <Panel title="By district" padded={false}><DataTable rows={d.byDistrict} rowKey={(r) => r.name} caption="By district" csvName="share_by_district.csv" columns={columns('District')} minWidth={900} /></Panel>
          </div>
        )}
      </Loading>
    </div>
  );
}

/** SARRA HQ reports. `base` is where these pages live for the role (/dashboard/admin/reports …). */
export function HqReportsPage({ view, base, projectHref }) {
  useMoneyUnit();
  return (
    <div className="mx-auto max-w-[1500px] space-y-5 p-4 pb-16 sm:p-6">
      <header className="flex flex-wrap items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy/10 text-navy" aria-hidden="true"><Landmark className="h-5 w-5" /></span>
        <div>
          <h1 className="text-3xl font-extrabold text-navy">Reports</h1>
          <p className="text-sm text-slate-500">Consolidated MPR master sheet, department-wise and district-wise reports, and SARRA / department shares. Every report downloads as Excel.</p>
        </div>
      </header>
      <nav aria-label="Reports" className="flex flex-wrap gap-2">
        {VIEWS.map(({ id, label, icon: Icon }) => (
          <Link key={id} href={`${base}/${id}`} aria-current={view === id ? 'page' : undefined}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 ${view === id ? 'border-navy bg-navy text-white shadow-sm' : 'border-slate-200 bg-white text-slate-700 hover:border-navy/40 hover:text-navy'}`}>
            <Icon className="h-4 w-4" aria-hidden="true" />{label}
          </Link>
        ))}
      </nav>
      {view === 'mpr-master' && <MprMaster />}
      {view === 'departments' && <Departments />}
      {view === 'districts' && <Districts projectHref={projectHref} />}
      {view === 'shares' && <Shares />}
    </div>
  );
}
