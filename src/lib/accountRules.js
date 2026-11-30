import { USER_ROLES, isSystemAdmin, workflowRoleOf } from '@/constants/roles';

/**
 * Who looks after which login (mirrors the backend's userAccess.service). The same person
 * approves a registration or request for the account, may add it directly, and may
 * activate or deactivate it. The HQ Administrator can do all of it for every account.
 *
 *   PIA Maker, Checker, Approver      District Approver of that district
 *   District Maker, District Checker  District Approver of that district
 *   District Approver                 HQ Approver
 *   HQ Maker, HQ Checker              HQ Approver
 *   M&E administrator, M&E officer    HQ Approver
 *   HQ Approver, HQ Administrator     HQ Administrator
 */

const { SUPER_ADMIN, DD_LEVEL, PIA_OFFICER, MND_SUPER_ADMIN, MND_OFFICER } = USER_ROLES;

/** Every kind of login, in the order they are offered. */
export const ACCOUNT_TYPES = [
  { key: 'PIA_MAKER', role: PIA_OFFICER, workflowRole: 'MAKER', label: 'PIA Maker', tier: 'PIA' },
  { key: 'PIA_CHECKER', role: PIA_OFFICER, workflowRole: 'CHECKER', label: 'PIA Checker', tier: 'PIA' },
  { key: 'PIA_APPROVER', role: PIA_OFFICER, workflowRole: 'APPROVER', label: 'PIA Approver', tier: 'PIA' },
  { key: 'DD_MAKER', role: DD_LEVEL, workflowRole: 'MAKER', label: 'District Maker', tier: 'District' },
  { key: 'DD_CHECKER', role: DD_LEVEL, workflowRole: 'CHECKER', label: 'District Checker', tier: 'District' },
  { key: 'DD_APPROVER', role: DD_LEVEL, workflowRole: 'APPROVER', label: 'District Approver', tier: 'District' },
  { key: 'HQ_MAKER', role: SUPER_ADMIN, workflowRole: 'MAKER', label: 'HQ Maker', tier: 'SARRA HQ' },
  { key: 'HQ_CHECKER', role: SUPER_ADMIN, workflowRole: 'CHECKER', label: 'HQ Checker', tier: 'SARRA HQ' },
  { key: 'HQ_APPROVER', role: SUPER_ADMIN, workflowRole: 'APPROVER', label: 'HQ Approver', tier: 'SARRA HQ' },
  { key: 'HQ_ADMIN', role: SUPER_ADMIN, workflowRole: null, label: 'HQ Administrator (full access)', tier: 'SARRA HQ' },
  { key: 'MND_OFFICER', role: MND_OFFICER, workflowRole: null, label: 'M&E Officer', tier: 'M&E' },
  { key: 'MND_ADMIN', role: MND_SUPER_ADMIN, workflowRole: null, label: 'M&E Administrator', tier: 'M&E' },
];

/** Types anyone may register for on the public page (never an administrator). */
export const REGISTRABLE = ACCOUNT_TYPES.filter((type) => !['HQ_ADMIN', 'MND_ADMIN'].includes(type.key));

export const needsDistrict = (type) => [DD_LEVEL, PIA_OFFICER].includes(type?.role);
export const needsDepartment = (type) => type?.role === PIA_OFFICER;

/** DISTRICT (its District Approver), HQ (the HQ Approver) or ADMIN (the HQ Administrator). */
export const keeperOf = (type) => {
  const role = type?.workflowRole || ([DD_LEVEL, PIA_OFFICER].includes(type?.role) ? 'MAKER' : null);
  if (type?.role === PIA_OFFICER) return 'DISTRICT';
  if (type?.role === DD_LEVEL) return role === 'APPROVER' ? 'HQ' : 'DISTRICT';
  if (type?.role === SUPER_ADMIN) return ['MAKER', 'CHECKER'].includes(role) ? 'HQ' : 'ADMIN';
  if ([MND_SUPER_ADMIN, MND_OFFICER].includes(type?.role)) return 'HQ';
  return 'ADMIN';
};

/** "the Almora District Approver", "the HQ Approver", "the HQ Administrator". */
export const keeperLabel = (type, district) => ({
  DISTRICT: `the ${district ? `${district} ` : ''}District Approver`,
  HQ: 'the HQ Approver',
  ADMIN: 'the HQ Administrator',
}[keeperOf(type)]);

const tierOf = (user) => ({ [SUPER_ADMIN]: 'HQ', [DD_LEVEL]: 'DISTRICT', [PIA_OFFICER]: 'PIA' }[user?.role]);
const is = (user, tier, role) => tierOf(user) === tier && workflowRoleOf(user) === role;

/**
 * How `user` may add a login of `type` (in `district`): 'direct' (added at once, invitation
 * emailed), 'request' (goes to the account's approver), or null (not allowed).
 */
export const addModeFor = (user, type, district) => {
  if (!user || !type) return null;
  if (isSystemAdmin(user)) return 'direct';
  if (type.key === 'HQ_ADMIN') return null;
  const keeper = keeperOf(type);
  if (keeper === 'HQ' && is(user, 'HQ', 'APPROVER')) return 'direct';
  if (keeper === 'DISTRICT' && is(user, 'DISTRICT', 'APPROVER') && user.district && (!district || district === user.district)) return 'direct';
  if (is(user, 'HQ', 'MAKER')) return 'request';
  if (is(user, 'DISTRICT', 'MAKER') && user.district && needsDistrict(type) && (!district || district === user.district)) return 'request';
  return null;
};

/** The login types `user` may add at all (directly or by request). */
export const addableTypes = (user) => ACCOUNT_TYPES.filter((type) => addModeFor(user, type, null));

/** A district user adds logins of their own district only. */
export const lockedDistrictOf = (user) => (tierOf(user) === 'DISTRICT' && !isSystemAdmin(user) ? user.district || null : null);
