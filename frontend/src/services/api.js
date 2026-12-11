
const API_BASE_URL =
  "https://uq8tforcsa.execute-api.us-east-2.amazonaws.com";

export async function getProject(projectId) {
  const response = await fetch(
    `${API_BASE_URL}/projects/${projectId}`
  );

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  return await response.json();
}
