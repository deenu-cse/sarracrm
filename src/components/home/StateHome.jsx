"use client";
import React from 'react';
import Link from 'next/link';
import { BarChart3, CalendarClock, IndianRupee, ListChecks, Lock, ScrollText, UserPlus, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/analytics/AnalyticsParts';
import { PROJECT_GROUPS, ProjectOverview } from '@/components/projects/ProjectOverview';
import { ActionLink, Card, Empty, HomeShell, MoneyFlow, PendingStages, ReportRows, SeeAll, TaskList, TrendBars, ago, lakh, rowLink, shortLakh, td, th, useHome } from './HomeKit';

/** District-wise comparison in the report design: sanctioned, expenditure and balance, progress and reports. */
export const DISTRICT_COLUMNS = [
  { key: 'name', label: 'District' },
  { key: 'projects', label: 'Projects', align: 'right', sum: true },
  { key: 'sanctionedLakh', label: 'Sanctioned', money: true, sum: true, group: 'Financial', tone: 'blue' },
  { key: 'spentLakh', label: 'Expenditure', money: true, sum: true, group: 'Financial', tone: 'blue' },
  { key: 'balanceLakh', label: 'Balance', money: true, sum: true, group: 'Financial', tone: 'blue' },
  { key: 'financialPercent', label: '% Spent', percent: true, group: 'Progress', tone: 'green', total: (rows) => { const b = rows.reduce((s, r) => s + (Number(r.sanctionedLakh) || 0), 0); const x = rows.reduce((s, r) => s + (Number(r.spentLakh) || 0), 0); return b > 0 ? Math.round((x / b) * 1000) / 10 : 0; } },
  { key: 'physicalPercent', label: '% Physical', percent: true, group: 'Progress', tone: 'green' },
  { key: 'inReview', label: 'In verification', align: 'right', sum: true, group: 'Monthly reports', tone: 'orange' },
];

const ROLE_TEXT = {
  MAKER: { line: 'SARRA HQ · Maker', empty: 'No returned project or report to compile is waiting on you.' },
  CHECKER: { line: 'SARRA HQ · Checker', empty: 'No project, target revision or report is waiting for your verification.' },
  APPROVER: { line: 'SARRA HQ · Approver', empty: 'No project, target revision, report or closure is waiting for your approval.' },
  ADMIN: { line: 'SARRA HQ · Administrator', empty: 'Every district with projects has an active District Maker.' },
};

const STAGE_HREF = '/dashboard/admin/projects';

/** Consolidated SARRA HQ dashboard. Maker, Checker, Approver and the administrator each see their own work first. */
export function StateHome() {
  const home = useHome();
  const data = home.data;
  const role = data?.workflowRole || 'ADMIN';
  const text = ROLE_TEXT[role] || ROLE_TEXT.ADMIN;
  const k = data?.kpis;

  const actions = {
    MAKER: null,
    CHECKER: <ActionLink href={STAGE_HREF} icon={ListChecks} primary>Project Status</ActionLink>,
    APPROVER: <ActionLink href={STAGE_HREF} icon={ListChecks} primary>Project Status</ActionLink>,
    ADMIN: <><ActionLink href="/dashboard/admin/audit-logs" icon={ScrollText}>Audit Logs</ActionLink><ActionLink href="/dashboard/admin/users/new" icon={UserPlus} primary>Add User</ActionLink></>,
  }[role];

  return (
    <HomeShell home={home} roleLine={text.line} actions={actions}>
      {data && (
        <>
          <TaskList tasks={data.tasks} emptyText={text.empty} />

          {role !== 'ADMIN' && data.reviewQueue?.length > 0 && (
            <Card collapsible storageKey="hq-queue" title="Reports awaiting your action" aside={<SeeAll href="/dashboard/admin/mprs" />} padded={false}>
              <ReportRows reports={data.reviewQueue} empty="Nothing is waiting." />
            </Card>
          )}

          <Card collapsible storageKey="hq-overview" title="Project Overview" aside={<SeeAll href={STAGE_HREF}>Project Status</SeeAll>}>
            <ProjectOverview
              groups={PROJECT_GROUPS.filter((group) => group.key !== 'REJECTED')}
              counts={{ '': k.projects, PENDING: k.pendingChecker + k.pendingApprover, APPROVED: k.sanctioned }}
              hrefFor={(group) => (group ? `${STAGE_HREF}?group=${group}` : STAGE_HREF)}
              extra={[{ key: 'AMOUNT', label: 'Sanctioned Amount', sub: `${k.sanctioned} sanctioned project${k.sanctioned === 1 ? '' : 's'}`, icon: IndianRupee, color: 'violet', value: lakh(k.sanctionedLakh), href: '/dashboard/admin/analytics' }]}
            />
          </Card>

          <Card collapsible storageKey="hq-mpr" title="MPR Overview" aside={<SeeAll href="/dashboard/admin/mprs">MPR verification</SeeAll>}>
            <PendingStages stages={data.pendingByStage} tiers={['HQ', 'District']} />
            <p className="mt-3 text-xs text-slate-500">{k.mprVerified} verified by State · {k.mprReturned} returned for correction.</p>
          </Card>

          {role === 'ADMIN' && data.users && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
              <Card collapsible storageKey="hq-users" className="lg:col-span-3" title="Users by tier and role" aside={<SeeAll href="/dashboard/admin/users">Manage users</SeeAll>} padded={false}>
                <table className="w-full">
                  <caption className="sr-only">Users by role</caption>
                  <thead><tr className="border-b border-slate-100 bg-slate-50/70"><th scope="col" className={`${th} pl-5`}>Role</th><th scope="col" className={`${th} text-right`}>Active</th><th scope="col" className={`${th} pr-5 text-right`}>All</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.users.groups.map((group) => (
                      <tr key={group.label}>
                        <th scope="row" className={`${td} pl-5 text-left font-medium text-slate-900`}><span className="inline-flex items-center gap-2"><Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />{group.label}</span></th>
                        <td className={`${td} text-right font-semibold tabular-nums ${group.active === 0 ? 'text-red-700' : 'text-slate-900'}`}>{group.active}</td>
                        <td className={`${td} pr-5 text-right tabular-nums`}>{group.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
              <Card collapsible storageKey="hq-newest" className="lg:col-span-2" title="Newest accounts" padded={false}>
                {data.users.recent.length === 0 ? <div className="p-5"><Empty>No accounts yet.</Empty></div> : (
                  <ul className="divide-y divide-slate-100">
                    {data.users.recent.map((account) => (
                      <li key={account.id} className="px-5 py-3">
                        <p className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-900"><span className="truncate">{account.name}</span>{account.status !== 'ACTIVE' && <span className="flex-shrink-0 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">{account.status.toLowerCase()}</span>}</p>
                        <p className="truncate text-xs text-slate-500">{account.role} · added {ago(account.createdAt)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          )}

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <Card collapsible storageKey="hq-funds" title="State Funds" aside={<SeeAll href="/dashboard/admin/analytics"><BarChart3 className="h-3 w-3" aria-hidden="true" /> Analytics</SeeAll>}>
              <MoneyFlow sanctionedLakh={k.sanctionedLakh} spentLakh={k.spentLakh} balanceLakh={k.balanceLakh} />
            </Card>
            <Card collapsible storageKey="hq-trend" title="Last Six Months">
              <TrendBars trend={data.trend} />
            </Card>
          </div>

          <Card collapsible storageKey="hq-recent" title="Recently Created Project & Status" aside={<SeeAll href={STAGE_HREF} />} padded={false}>
            {data.recentProjects.length === 0 ? <div className="p-5"><Empty>No project has been created yet.</Empty></div> : (
              <ol className="divide-y divide-slate-100">
                {data.recentProjects.map((project, index) => (
                  <li key={project.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <span className="flex min-w-0 items-start gap-3">
                      <span className="w-6 flex-shrink-0 pt-0.5 text-right text-sm font-bold tabular-nums text-slate-400">{index + 1}</span>
                      <span className="min-w-0">
                        <Link href={project.href} className={`block max-w-xs truncate text-sm ${rowLink}`}>{project.name}</Link>
                        <span className="block truncate text-xs text-slate-500"><span className="font-mono">{project.code}</span> · {project.district} · created {ago(project.createdAt || project.updatedAt)}</span>
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="text-sm font-semibold tabular-nums text-slate-700">{shortLakh(project.totalLakh)}</span>
                      {project.closed ? <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700"><Lock className="h-3 w-3" aria-hidden="true" /> Closed</span> : <Badge status={project.status} kind="project" />}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card collapsible storageKey="hq-districts" title="District-wise Comparison" aside={<SeeAll href="/dashboard/admin/deadlines"><CalendarClock className="h-3 w-3" aria-hidden="true" /> Deadlines</SeeAll>} padded={false}>
            <DataTable rows={data.districts} columns={DISTRICT_COLUMNS} rowKey={(row) => row.name} caption="Districts" csvName="district_comparison.csv"
              defaultSort={{ key: 'name', direction: 'asc' }} minWidth={820} emptyText="No sanctioned project yet." />
          </Card>
        </>
      )}
    </HomeShell>
  );
}
