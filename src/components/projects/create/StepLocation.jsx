"use client";
import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import {
  fetchDistricts, fetchBlocks, fetchGramPanchayats, fetchVillages,
  createBlock, createGramPanchayat, createVillage,
} from '@/lib/projectApi';
import { normalizeText } from '@/components/ui/SearchableSelect';
import { AddMasterDialog } from './AddMasterDialog';
import { ActionButton, Field, Notice, StepCard, inputClass, useMasterList } from './parts';

/** "Village is not in the list": write its name; it is added under the selected Gram Panchayat and selected. */
function TypedVillage({ gramPanchayat, villages, onAdded }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const done = (record) => { onAdded(record); setName(''); setOpen(false); setError(''); };
  const add = async () => {
    const clean = name.replace(/\s+/g, ' ').trim();
    if (clean.length < 2) { setError('Write the village name (at least 2 characters).'); return; }
    const existing = villages.items.find((item) => normalizeText(item.name) === normalizeText(clean));
    if (existing) { done(existing); return; }
    setBusy(true);
    setError('');
    try {
      const created = await createVillage(gramPanchayat.id, clean);
      villages.reload();
      done(created);
    } catch (err) {
      if (err?.data?.existing?.id) done(err.data.existing);
      else setError(err?.message || 'Unable to add the village. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-2">
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={open} onChange={(event) => { setOpen(event.target.checked); setError(''); }} className="h-4 w-4 rounded border-slate-300 text-navy focus:ring-navy/40" />
        Village is not in the list — write its name
      </label>
      {open && (!gramPanchayat
        ? <p className="mt-2 text-xs font-medium text-amber-800">Select the block and Gram Panchayat first; the village is added under that Gram Panchayat.</p>
        : (
          <div className="mt-2 flex flex-wrap items-start gap-2">
            <input aria-label="Village name" value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); add(); } }} maxLength={80} placeholder={`Village in ${gramPanchayat.name}`} className={`${inputClass(Boolean(error))} min-w-[12rem] flex-1`} />
            <ActionButton variant="secondary" loading={busy} onClick={add}>Add village</ActionButton>
            {error && <p role="alert" className="w-full text-xs font-medium text-red-700">{error}</p>}
          </div>
        ))}
    </div>
  );
}

/** Step 1 — District → Block → Gram Panchayat → Village. */
export function StepLocation({ state, dispatch, errors, showErrors }) {
  const { district, block, gramPanchayat, village } = state.location;
  const districtLocked = Boolean(state.projectId);
  const existingProject = state.mode !== 'create';

  // Each list is loaded for its own parent only, so unrelated children never appear.
  const districts = useMasterList(fetchDistricts, 'districts');
  const blocks = useMasterList(() => fetchBlocks(district.id), district ? district.id : null);
  const gramPanchayats = useMasterList(() => fetchGramPanchayats(block.id), block ? block.id : null);
  const villages = useMasterList(() => fetchVillages(gramPanchayat.id), gramPanchayat ? gramPanchayat.id : null);

  const [addConfig, setAddConfig] = useState(null);

  const setLevel = (level, value) => dispatch({
    type: 'SET_LOCATION',
    level,
    value: value ? { id: value.id, name: value.name } : null,
  });

  const openAdd = (level, initialName) => {
    const configs = {
      block: {
        noun: 'Block',
        context: [{ label: 'District', value: district?.name }],
        existing: blocks.items,
        create: (name) => createBlock(district.id, name),
        reload: blocks.reload,
      },
      gramPanchayat: {
        noun: 'Gram Panchayat',
        context: [{ label: 'District', value: district?.name }, { label: 'Block', value: block?.name }],
        existing: gramPanchayats.items,
        create: (name) => createGramPanchayat(block.id, name),
        reload: gramPanchayats.reload,
      },
      village: {
        noun: 'Village',
        context: [
          { label: 'District', value: district?.name },
          { label: 'Block', value: block?.name },
          { label: 'Gram Panchayat', value: gramPanchayat?.name },
        ],
        existing: villages.items,
        create: (name) => createVillage(gramPanchayat.id, name),
        reload: villages.reload,
      },
    };
    setAddConfig({ ...configs[level], level, initialName });
  };

  const errorFor = (level) => (showErrors ? errors[level] : '');

  return (
    <StepCard
      step={1}
      title="Project Location"
      description="Select the district. Block, Gram Panchayat and Village are optional; each list only shows places that belong to the selection above it."
    >
      {districtLocked && (
        <div className="mb-5">
          <Notice tone="info">
            The district is locked because Project ID <strong>{state.projectId.projectId}</strong> {existingProject ? 'was issued' : 'has been generated'} for it. Block, Gram Panchayat and Village can still be changed.
          </Notice>
        </div>
      )}

      <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
        <Field id="loc-district" label="District" required error={errorFor('district') || (!districts.loading && districts.error) || ''}>
          <div className="relative">
            <SearchableSelect
              id="loc-district"
              noun="district"
              value={district}
              options={districts.items}
              onChange={(value) => setLevel('district', value)}
              placeholder="Select district"
              searchPlaceholder="Search district…"
              loading={districts.loading}
              error={districts.error}
              onRetry={districts.reload}
              disabled={districtLocked}
              clearable={!districtLocked}
              invalid={Boolean(errorFor('district'))}
              aria-describedby={errorFor('district') ? 'loc-district-error' : undefined}
            />
            {districtLocked && <Lock className="pointer-events-none absolute right-9 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />}
          </div>
        </Field>

        <Field id="loc-block" label="Block" optional error={errorFor('block')}>
          <SearchableSelect
            id="loc-block"
            noun="block"
            value={block}
            options={blocks.items}
            onChange={(value) => setLevel('block', value)}
            placeholder="Select block"
            searchPlaceholder="Search block…"
            loading={blocks.loading}
            error={blocks.error}
            onRetry={blocks.reload}
            disabled={!district}
            disabledReason="Select a district first"
            invalid={Boolean(errorFor('block'))}
            onCreate={(name) => openAdd('block', name)}
            aria-describedby={errorFor('block') ? 'loc-block-error' : undefined}
          />
        </Field>

        <Field id="loc-gp" label="Gram Panchayat" optional error={errorFor('gramPanchayat')}>
          <SearchableSelect
            id="loc-gp"
            noun="Gram Panchayat"
            value={gramPanchayat}
            options={gramPanchayats.items}
            onChange={(value) => setLevel('gramPanchayat', value)}
            placeholder="Select Gram Panchayat"
            searchPlaceholder="Search Gram Panchayat…"
            loading={gramPanchayats.loading}
            error={gramPanchayats.error}
            onRetry={gramPanchayats.reload}
            disabled={!block}
            disabledReason="Select a block first"
            invalid={Boolean(errorFor('gramPanchayat'))}
            onCreate={(name) => openAdd('gramPanchayat', name)}
            aria-describedby={errorFor('gramPanchayat') ? 'loc-gp-error' : undefined}
          />
        </Field>

        <Field id="loc-village" label="Village Name" optional error={errorFor('village')}>
          <SearchableSelect
            id="loc-village"
            noun="village"
            value={village}
            options={villages.items}
            onChange={(value) => setLevel('village', value)}
            placeholder="Select village"
            searchPlaceholder="Search village…"
            loading={villages.loading}
            error={villages.error}
            onRetry={villages.reload}
            disabled={!gramPanchayat}
            disabledReason="Select a Gram Panchayat first"
            invalid={Boolean(errorFor('village'))}
            onCreate={(name) => openAdd('village', name)}
            aria-describedby={errorFor('village') ? 'loc-village-error' : undefined}
          />
          <TypedVillage gramPanchayat={gramPanchayat} villages={villages} onAdded={(record) => setLevel('village', record)} />
        </Field>
      </div>

      <AddMasterDialog
        config={addConfig}
        onClose={() => setAddConfig(null)}
        onCreated={(record) => {
          addConfig.reload();
          setLevel(addConfig.level, record);
        }}
      />
    </StepCard>
  );
}
