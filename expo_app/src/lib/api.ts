// src/lib/api.ts
// Tất cả API calls đến server Next.js tại https://qlmmtb.io.vn

import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = 'https://qlmmtb.io.vn';

// ─── Auth ───────────────────────────────────────────
export async function loginApi(username: string, password: string) {
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Đăng nhập thất bại');
  }
  return res.json(); // { success: true, user: { id, username, name, role, department } }
}

// ─── Machines ────────────────────────────────────────
export async function getMachinesApi(params?: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  project?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.status) qs.set('status', params.status);
  if (params?.search) qs.set('search', params.search);
  if (params?.project) qs.set('project', params.project);

  const res = await fetch(`${API_URL}/api/machines?${qs.toString()}`);
  if (!res.ok) throw new Error('Không thể tải danh sách máy móc');
  return res.json(); // { data: Machine[], total, page, limit }
}

// ─── Vehicles ────────────────────────────────────────
export async function getVehiclesApi(params?: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  project?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.status) qs.set('status', params.status);
  if (params?.search) qs.set('search', params.search);
  if (params?.project) qs.set('project', params.project);

  const res = await fetch(`${API_URL}/api/vehicles?${qs.toString()}`);
  if (!res.ok) throw new Error('Không thể tải danh sách phương tiện');
  return res.json();
}

// ─── Vehicle Detail / Logs ────────────────────────────
export async function getVehicleLogsApi(machineCode: string, params?: { type?: string; limit?: number }) {
  const qs = new URLSearchParams();
  qs.set('machine_code', machineCode);
  if (params?.type) qs.set('type', params.type);
  if (params?.limit) qs.set('limit', String(params.limit));

  const res = await fetch(`${API_URL}/api/repairs?${qs.toString()}`);
  if (!res.ok) throw new Error('Không thể tải nhật ký');
  return res.json();
}

export async function getMaintenanceStandardsApi(machineCode: string, model?: string) {
  let url = `${API_URL}/api/maintenance-standards?machine_code=${encodeURIComponent(machineCode)}`;
  if (model) {
    url += `&model=${encodeURIComponent(model)}`;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error('Không thể tải định mức bảo dưỡng');
  return res.json();
}

export async function updateVehicleHoursApi(machineId: string, machineCode: string, hours: number, forceUpdate = false) {
  const res = await fetch(`${API_URL}/api/machines/update-hours`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ machineId, machineCode, hours, force_update: forceUpdate }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || err.message || 'Không thể cập nhật giờ máy');
  }
  return res.json();
}


export async function getRepairsApi(params?: {
  status?: string;
  machineCode?: string;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.machineCode) qs.set('machine_code', params.machineCode);
  if (params?.limit) qs.set('limit', String(params.limit));

  const res = await fetch(`${API_URL}/api/repairs?${qs.toString()}`);
  if (!res.ok) throw new Error('Không thể tải danh sách phiếu sửa chữa');
  return res.json();
}

export async function updateRepairApi(id: string, params: { 
  ticket_number?: string; 
  status?: string; 
  odo_hours?: number | null; 
  operator_name?: string; 
  description?: string; 
  repair_team?: string;
  type?: string;
  completion_time?: string | null;
  team_leader?: string | null;
  warehouse_keeper?: string | null;
  materials?: any[];
}) {




  const res = await fetch(`${API_URL}/api/repairs`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, ...params }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Không thể cập nhật phiếu');
  }
  return res.json();
}



// ─── Projects ────────────────────────────────────────
export async function getProjectsApi() {
  const res = await fetch(`${API_URL}/api/projects`);
  if (!res.ok) throw new Error('Không thể tải danh sách dự án');
  return res.json(); // { success: true, data: Project[] }
}

// ─── AsyncStorage helpers ─────────────────────────────
const USER_KEY = 'vincons_user';
const PROJECT_KEY = 'vincons_project';

export async function saveUser(user: any) {
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function getUser() {
  const raw = await AsyncStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function clearUser() {
  await AsyncStorage.removeItem(USER_KEY);
  await AsyncStorage.removeItem(PROJECT_KEY);
}

export async function saveCurrentProject(project: any) {
  await AsyncStorage.setItem(PROJECT_KEY, JSON.stringify(project));
}

export async function getCurrentProject() {
  const raw = await AsyncStorage.getItem(PROJECT_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function searchWarehouseMaterialsApi(q: string) {
  const res = await fetch(`${API_URL}/api/warehouse-materials?q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error('Không thể tải gợi ý vật tư');
  return res.json();
}

export async function getSignersApi() {
  const res = await fetch(`${API_URL}/api/signers`);
  if (!res.ok) throw new Error('Không thể tải danh sách người ký');
  return res.json();
}

