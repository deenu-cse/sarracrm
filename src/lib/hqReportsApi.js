import axiosInstance from '@/lib/axiosInstance';
import { ApiFailure, request } from '@/lib/projectApi';

/** SARRA HQ reports: MPR master sheet, department-wise, district-wise and share reports. */

const q = (params = {}) => new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();

const saveBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

export const downloadFile = async (path, fallbackName) => {
  try {
    const response = await axiosInstance.get(path, { responseType: 'blob' });
    const named = /filename="?([^";]+)"?/i.exec(response.headers?.['content-disposition'] || '');
    saveBlob(response.data, named ? named[1] : fallbackName);
  } catch (err) {
    const status = err?.response?.status || 0;
    throw new ApiFailure(status === 401 ? 'Your session has expired. Please sign in again.' : 'The file could not be prepared. Please try again.', { status });
  }
};

export const fetchMprMaster = (params) => request(() => axiosInstance.get(`/hq-reports/mpr-master?${q(params)}`), 'Unable to load the MPR master report. Please try again.');
export const downloadMprMaster = (params) => downloadFile(`/hq-reports/mpr-master/excel?${q(params)}`, 'SARRA_MPR_MASTER_SHEET.xlsx');
export const fetchDepartmentReport = (params) => request(() => axiosInstance.get(`/hq-reports/departments?${q(params)}`), 'Unable to load the department-wise report. Please try again.');
export const downloadDepartmentReport = (params) => downloadFile(`/hq-reports/departments/excel?${q(params)}`, 'SARRA_Department_wise.xlsx');
export const fetchDistrictReport = (params) => request(() => axiosInstance.get(`/hq-reports/districts?${q(params)}`), 'Unable to load the district-wise report. Please try again.');
export const downloadDistrictReport = (params) => downloadFile(`/hq-reports/districts/excel?${q(params)}`, 'SARRA_District_wise.xlsx');
export const fetchShareReport = (params) => request(() => axiosInstance.get(`/hq-reports/shares?${q(params)}`), 'Unable to load the share report. Please try again.');
export const downloadShareReport = (params) => downloadFile(`/hq-reports/shares/excel?${q(params)}`, 'SARRA_SARRA_and_department_share.xlsx');

/** Every project with all its details (Excel), with the Project Status filters. */
export const downloadProjectDetails = (params) => downloadFile(`/hq-reports/projects/excel?${q(params)}`, 'SARRA_Project_Details.xlsx');

/** Sanction certificate of a project (PDF). */
export const downloadSanctionCertificate = (projectId, sanctionId) => downloadFile(`/sanctions/${encodeURIComponent(projectId)}/certificate`, `Sanction-Certificate-${sanctionId || projectId}.pdf`);
