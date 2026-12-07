"use client";
import React, { useEffect, useRef, useState } from 'react';
import { NumericInput } from '@/components/ui/NumericInput';
import { MONEY_UNITS, useMoneyUnit } from '@/lib/moneyUnit';

// Amounts are kept in lakh with 5 decimals (to the rupee); these decimals keep the rupee in each unit.
const DECIMALS = { RUPEES: 0, THOUSAND: 3, LAKH: 5, CRORE: 7 };
const fixed = (value, decimals) => {
  const text = (Math.round((value + Number.EPSILON) * 10 ** decimals) / 10 ** decimals).toFixed(decimals);
  return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text;
};
const toUnit = (lakh, unit) => (lakh === '' || lakh === null || lakh === undefined || Number.isNaN(Number(lakh)) ? '' : fixed(Number(lakh) * MONEY_UNITS[unit].perLakh, DECIMALS[unit]));
const toLakh = (text, unit) => (text === '' ? '' : fixed(Number(text) / MONEY_UNITS[unit].perLakh, 5));

/**
 * Money box for the project form: the amount is kept in lakh (as before), but typed and shown in
 * the unit chosen with the Rupees / Thousand / Lakh / Crore switch.
 */
export function UnitMoneyInput({ value, onChange, ...props }) {
  const unit = useMoneyUnit();
  const [text, setText] = useState(() => toUnit(value, unit));
  const sent = useRef(value);
  // A new unit, or an amount changed elsewhere, is shown afresh; what is being typed is left alone.
  useEffect(() => { setText(toUnit(value, unit)); sent.current = value; }, [unit]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (value !== sent.current) { setText(toUnit(value, unit)); sent.current = value; } }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (next) => {
    setText(next);
    const clean = next.endsWith('.') ? next.slice(0, -1) : next;
    const lakh = clean === '' ? '' : toLakh(clean, unit);
    sent.current = lakh;
    onChange(lakh);
  };

  return (
    <NumericInput
      {...props}
      value={text}
      onChange={change}
      allowDecimal={DECIMALS[unit] > 0}
      maxDecimals={DECIMALS[unit]}
      minDecimalsOnBlur={unit === 'RUPEES' ? 0 : 2}
      prefix="₹"
      suffix={MONEY_UNITS[unit].long || 'Rupees'}
    />
  );
}
