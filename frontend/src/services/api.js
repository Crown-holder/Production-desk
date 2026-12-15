const API_BASE_URL = "https://uq8tforcsa.execute-api.us-east-2.amazonaws.com";
const enc = encodeURIComponent;
async function request(path, method = 'GET', body) {
  const response = await fetch(`${API_BASE_URL}${path}`, { method, ...(body === undefined ? {} : {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || `API request failed: ${response.status}`);
  return data;
}
const project = id => `/projects/${enc(id)}`;
const scene = (p,s) => `${project(p)}/scenes/${enc(s)}`;
const shot = (p,s,h) => `${scene(p,s)}/shots/${enc(h)}`;
export async function getProjects(userId = 'U001') { return (await request(`/projects?userId=${enc(userId)}`)).projects || []; }
export const getProject = p => request(project(p));
export const createProject = data => request('/projects','POST',data);
export async function getScenes(p) { return (await request(`${project(p)}/scenes`)).scenes || []; }
export const createScene = (p,data) => request(`${project(p)}/scenes`,'POST',data);
export const updateScene = (p,s,data) => request(scene(p,s),'PUT',data);
export const deleteScene = (p,s) => request(scene(p,s),'DELETE');
export const reorderScene = (p,s,sceneNumber) => request(`${scene(p,s)}/reorder`,'PUT',{sceneNumber});
export async function getShots(p,s) { return (await request(`${scene(p,s)}/shots`)).shots || []; }
export const createShot = (p,s,data) => request(`${scene(p,s)}/shots`,'POST',data);
export const updateShot = (p,s,h,data) => request(shot(p,s,h),'PUT',data);
export const deleteShot = (p,s,h) => request(shot(p,s,h),'DELETE');
export const reorderShot = (p,s,h,shotNumber) => request(`${shot(p,s,h)}/reorder`,'PUT',{shotNumber});
export const getVisualBible = p => request(`${project(p)}/visual-bible`);
export const updateVisualBible = (p,data) => request(`${project(p)}/visual-bible`,'PUT',data);
