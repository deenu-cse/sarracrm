"use client";
import React, { Children, cloneElement, isValidElement, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/** The first <Pie> inside a chart, and the colours of its <Cell>s. */
const findPie = (node) => {
  let found = null;
  Children.forEach(node, (child) => {
    if (found || !isValidElement(child)) return;
    if (child.type === Pie) found = child;
    else if (child.props?.children) found = findPie(child.props.children);
  });
  return found;
};
const cellFills = (pie) => {
  const fills = [];
  const walk = (node) => Children.forEach(node, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === Cell) fills.push(child.props.fill);
    else if (child.props?.children) walk(child.props.children);
  });
  walk(pie?.props?.children);
  return fills;
};

/**
 * Wraps a pie chart (<ResponsiveContainer><PieChart>…</PieChart></ResponsiveContainer>) and
 * offers a Pie | Bar switch: "Bar" draws the same data, names and colours as a bar chart.
 */
export function PieBarSwitch({ children, defaultMode = 'pie' }) {
  const [mode, setMode] = useState(defaultMode);
  const container = Children.only(children);
  const pie = findPie(container.props.children);
  if (!pie) return container;

  const { width = '100%', height = '100%' } = container.props;
  const data = Array.isArray(pie.props.data) ? pie.props.data : [];
  const dataKey = typeof pie.props.dataKey === 'string' ? pie.props.dataKey : 'value';
  const nameKey = typeof pie.props.nameKey === 'string' ? pie.props.nameKey : 'name';
  const fills = cellFills(pie);
  const colour = (row, index) => fills[index % (fills.length || 1)] || row?.fill || row?.color || pie.props.fill || '#0a3d62';
  const button = (value, label) => (
    <button type="button" role="radio" aria-checked={mode === value} onClick={() => setMode(value)}
      className={`px-2 py-0.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 ${mode === value ? 'bg-navy text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
      {label}
    </button>
  );

  return (
    // data-chart-mode lets globals.css hide a pie's centre label (an overlay placed right after this switch) while bars are shown.
    <div className="relative" data-chart-mode={mode} style={{ width, height }}>
      <div role="radiogroup" aria-label="Chart type" className="absolute right-1 top-1 z-10 flex overflow-hidden rounded-md border border-slate-200 bg-white/95 text-[11px] font-bold shadow-sm print:hidden">
        {button('pie', 'Pie')}
        {button('bar', 'Bar')}
      </div>
      {mode === 'pie' ? cloneElement(container, { width: '100%', height: '100%' }) : (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 30, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey={nameKey} tick={{ fontSize: 11, fill: '#475569' }} interval={0} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} width={44} />
            <Tooltip cursor={{ fill: 'rgba(10,61,98,0.06)' }} />
            <Bar dataKey={dataKey} radius={[4, 4, 0, 0]} maxBarSize={56}>
              {data.map((row, index) => <Cell key={`bar-${index}`} fill={colour(row, index)} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
