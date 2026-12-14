const API_BASE_URL =
  "https://uq8tforcsa.execute-api.us-east-2.amazonaws.com";

// Retrieve all projects belonging to a user
export async function getProjects(userId = "U001") {
  const response = await fetch(
    `${API_BASE_URL}/projects?userId=${encodeURIComponent(userId)}`
  );

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  const data = await response.json();

  return data.projects || [];
}

// Retrieve an individual project
export async function getProject(projectId) {
  const response = await fetch(
    `${API_BASE_URL}/projects/${encodeURIComponent(projectId)}`
  );

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  return await response.json();
}

// Create a new project in AWS
export async function createProject(projectData) {
  const response = await fetch(
    `${API_BASE_URL}/projects`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(projectData)
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `API request failed: ${response.status}`
    );
  }

  return data;
}

// Retrieve all scenes belonging to a project
export async function getScenes(projectId) {
  const response = await fetch(
    `${API_BASE_URL}/projects/${encodeURIComponent(projectId)}/scenes`
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `API request failed: ${response.status}`
    );
  }

  return data.scenes || [];
}

// Create a new scene within a project
export async function createScene(projectId, sceneData) {
  const response = await fetch(
    `${API_BASE_URL}/projects/${encodeURIComponent(projectId)}/scenes`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(sceneData)
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `API request failed: ${response.status}`
    );
  }

  return data;
}

// Update an existing scene within a project
export async function updateScene(projectId, sceneId, sceneData) {
  const response = await fetch(
    `${API_BASE_URL}/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(sceneData)
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `API request failed: ${response.status}`
    );
  }

  return data;
}

// Delete an existing scene within a project
export async function deleteScene(projectId, sceneId) {
  const response = await fetch(
    `${API_BASE_URL}/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}`,
    {
      method: "DELETE"
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `API request failed: ${response.status}`
    );
  }

  return data;
}

// Change the position of a scene within a project
export async function reorderScene(projectId, sceneId, sceneNumber) {
  const response = await fetch(
    `${API_BASE_URL}/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}/reorder`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ sceneNumber })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `API request failed: ${response.status}`
    );
  }

  return data;
}

// Retrieve all shots belonging to a scene
export async function getShots(projectId, sceneId) {
  const response = await fetch(
    `${API_BASE_URL}/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}/shots`
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `API request failed: ${response.status}`
    );
  }

  return data.shots || [];
}

// Create a new shot within a scene
export async function createShot(projectId, sceneId, shotData) {
  const response = await fetch(
    `${API_BASE_URL}/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}/shots`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(shotData)
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `API request failed: ${response.status}`
    );
  }

  return data;
}

// Update an existing shot within a scene
export async function updateShot(projectId, sceneId, shotId, shotData) {
  const response = await fetch(
    `${API_BASE_URL}/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}/shots/${encodeURIComponent(shotId)}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(shotData)
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `API request failed: ${response.status}`
    );
  }

  return data;
}


// Delete an existing shot within a scene
export async function deleteShot(projectId, sceneId, shotId) {
  const response = await fetch(
    `${API_BASE_URL}/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}/shots/${encodeURIComponent(shotId)}`,
    {
      method: "DELETE"
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `API request failed: ${response.status}`
    );
  }

  return data;
}

// Change the position of a shot within a scene
export async function reorderShot(projectId, sceneId, shotId, shotNumber) {
  const response = await fetch(
    `${API_BASE_URL}/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}/shots/${encodeURIComponent(shotId)}/reorder`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ shotNumber })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `API request failed: ${response.status}`
    );
  }

  return data;
}
