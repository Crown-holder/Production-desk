import { useState, useEffect } from 'react';
import {
  getProjects,
  getProject,
  createProject as createProjectApi,
  getScenes,
  createScene as createSceneApi,
  updateScene as updateSceneApi,
  deleteScene as deleteSceneApi,
  reorderScene as reorderSceneApi
} from './services/api';
import './App.css';

const navigation = [
  { name: 'Overview', icon: '@' },
  { name: 'My Projects', icon: '>' },
  { name: 'Scene Breakdown', icon: '=' },
  { name: 'Shot Lists', icon: '0' },
  { name: 'Production Calendar', icon: '▦' },
  { name: 'Crew & Contacts', icon: '♙' },
  { name: 'Equipment', icon: '+' }
];

const projectColors = ['purple', 'blue', 'orange', 'green'];

function App() {
  const [projects, setProjects] = useState([]);
  const [activePage, setActivePage] = useState('Overview');

  const [selectedProject, setSelectedProject] = useState(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [detailError, setDetailError] = useState('');

  const [scenes, setScenes] = useState([]);
  const [isLoadingScenes, setIsLoadingScenes] = useState(false);
  const [sceneLoadError, setSceneLoadError] = useState('');
  const [showSceneModal, setShowSceneModal] = useState(false);
  const [sceneNumber, setSceneNumber] = useState('1');
  const [sceneHeading, setSceneHeading] = useState('');
  const [sceneLocation, setSceneLocation] = useState('');
  const [sceneTimeOfDay, setSceneTimeOfDay] = useState('Day');
  const [sceneDescription, setSceneDescription] = useState('');
  const [isCreatingScene, setIsCreatingScene] = useState(false);
  const [sceneCreateError, setSceneCreateError] = useState('');

  const [showEditSceneModal, setShowEditSceneModal] = useState(false);
  const [editingScene, setEditingScene] = useState(null);
  const [editSceneHeading, setEditSceneHeading] = useState('');
  const [editSceneLocation, setEditSceneLocation] = useState('');
  const [editSceneTimeOfDay, setEditSceneTimeOfDay] = useState('Day');
  const [editSceneDescription, setEditSceneDescription] = useState('');
  const [editSceneStatus, setEditSceneStatus] = useState('Planned');
  const [isUpdatingScene, setIsUpdatingScene] = useState(false);
  const [editSceneError, setEditSceneError] = useState('');

  const [showDeleteSceneModal, setShowDeleteSceneModal] = useState(false);
  const [sceneToDelete, setSceneToDelete] = useState(null);
  const [isDeletingScene, setIsDeletingScene] = useState(false);
  const [deleteSceneError, setDeleteSceneError] = useState('');

  const [sceneNumberDrafts, setSceneNumberDrafts] = useState({});
  const [isReorderingScene, setIsReorderingScene] = useState(false);
  const [reorderSceneError, setReorderSceneError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectType, setProjectType] = useState('Short Film');

  const [apiStatus, setApiStatus] = useState('Connecting to AWS...');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [loadError, setLoadError] = useState('');

  // Load saved projects from AWS when the dashboard opens.
  useEffect(() => {
    async function loadProjects() {
      try {
        setIsLoading(true);
        setLoadError('');

        const awsProjects = await getProjects('U001');

        const formattedProjects = awsProjects.map((project, index) => ({
          id: project.projectId,
          name: project.title,
          type: project.projectType,
          status: project.status,
          progress: 0,
          scenes: 0,
          color: projectColors[index % projectColors.length],
          description: project.description,
          createdAt: project.createdAt
        }));

        setProjects(formattedProjects);
        setApiStatus('AWS connected');
      } catch (error) {
        console.error('Unable to load projects:', error);
        setApiStatus('API connection failed');
        setLoadError('Unable to load projects from AWS. Please try again.');
      } finally {
        setIsLoading(false);
      }
    }

    loadProjects();
  }, []);

  // Load a project's details and its scenes from AWS.
  async function openProject(projectId, destinationPage = 'Project Overview') {
    try {
      setIsLoadingDetails(true);
      setDetailError('');
      setSceneLoadError('');
      setScenes([]);
      setSceneNumberDrafts({});
      setReorderSceneError('');
      setSelectedProject(null);
      setActivePage(destinationPage);

      const project = await getProject(projectId);

      const formattedProject = {
        id: project.projectId,
        name: project.title,
        type: project.projectType,
        status: project.status,
        description: project.description || '',
        createdAt: project.createdAt || ''
      };

      setSelectedProject(formattedProject);
      setIsLoadingDetails(false);
      setIsLoadingScenes(true);

      try {
        const projectScenes = await getScenes(projectId);
        setScenes(projectScenes);
        setProjects((current) =>
          current.map((item) =>
            item.id === projectId
              ? { ...item, scenes: projectScenes.length }
              : item
          )
        );
      } catch (error) {
        console.error('Unable to load scenes:', error);
        setSceneLoadError(
          error.message || 'Unable to retrieve scenes from AWS.'
        );
      } finally {
        setIsLoadingScenes(false);
      }
    } catch (error) {
      console.error('Unable to load project details:', error);
      setDetailError(
        error.message || 'Unable to retrieve project details from AWS.'
      );
      setIsLoadingDetails(false);
    }
  }

  // Return to the main dashboard.
  function returnToDashboard() {
    setSelectedProject(null);
    setScenes([]);
    setSceneNumberDrafts({});
    setReorderSceneError('');
    setDetailError('');
    setSceneLoadError('');
    setActivePage('Overview');
  }

  // Open the scene form with the next available scene number.
  function openSceneModal() {
    const nextNumber =
      scenes.reduce(
        (highest, scene) => Math.max(highest, Number(scene.sceneNumber) || 0),
        0
      ) + 1;

    setSceneNumber(String(nextNumber));
    setSceneHeading('');
    setSceneLocation('');
    setSceneTimeOfDay('Day');
    setSceneDescription('');
    setSceneCreateError('');
    setShowSceneModal(true);
  }

  // Open the edit form with the selected scene's current information.
  function openEditSceneModal(scene) {
    setEditingScene(scene);
    setEditSceneHeading(scene.heading || '');
    setEditSceneLocation(scene.location || '');
    setEditSceneTimeOfDay(scene.timeOfDay || 'Day');
    setEditSceneDescription(scene.description || '');
    setEditSceneStatus(scene.status || 'Planned');
    setEditSceneError('');
    setShowEditSceneModal(true);
  }

  // Save scene changes through API Gateway and AWS Lambda.
  async function saveSceneChanges(event) {
    event.preventDefault();
    if (!selectedProject || !editingScene || isUpdatingScene) return;

    try {
      setIsUpdatingScene(true);
      setEditSceneError('');
      await updateSceneApi(selectedProject.id, editingScene.sceneId, {
        heading: editSceneHeading.trim(),
        location: editSceneLocation.trim(),
        timeOfDay: editSceneTimeOfDay,
        description: editSceneDescription.trim(),
        status: editSceneStatus
      });

      const updatedScenes = await getScenes(selectedProject.id);
      setScenes(updatedScenes);
      setSceneNumberDrafts({});
      setReorderSceneError('');
      setProjects((current) =>
        current.map((project) =>
          project.id === selectedProject.id
            ? { ...project, scenes: updatedScenes.length }
            : project
        )
      );
      setShowEditSceneModal(false);
      setEditingScene(null);
      setApiStatus('AWS connected');
    } catch (error) {
      console.error('Unable to update scene:', error);
      setEditSceneError(error.message || 'Unable to update scene.');
    } finally {
      setIsUpdatingScene(false);
    }
  }

  // Open the delete confirmation dialog for a selected scene.
  function openDeleteSceneModal(scene) {
    setSceneToDelete(scene);
    setDeleteSceneError('');
    setShowDeleteSceneModal(true);
  }

  // Delete the selected scene through API Gateway and AWS Lambda.
  async function confirmDeleteScene() {
    if (!selectedProject || !sceneToDelete || isDeletingScene) return;

    try {
      setIsDeletingScene(true);
      setDeleteSceneError('');

      await deleteSceneApi(selectedProject.id, sceneToDelete.sceneId);

      const updatedScenes = await getScenes(selectedProject.id);
      setScenes(updatedScenes);
      setSceneNumberDrafts({});
      setReorderSceneError('');
      setProjects((current) =>
        current.map((project) =>
          project.id === selectedProject.id
            ? { ...project, scenes: updatedScenes.length }
            : project
        )
      );

      setShowDeleteSceneModal(false);
      setSceneToDelete(null);
      setApiStatus('AWS connected');
    } catch (error) {
      console.error('Unable to delete scene:', error);
      setDeleteSceneError(error.message || 'Unable to delete scene.');
    } finally {
      setIsDeletingScene(false);
    }
  }

  // Remove an unsaved scene-number edit from the input state.
  function resetSceneNumberDraft(sceneId) {
    setSceneNumberDrafts((current) => {
      const updated = { ...current };
      delete updated[sceneId];
      return updated;
    });
  }

  // Save a new scene position when the user presses Enter.
  async function saveSceneNumber(scene) {
    if (!selectedProject || isReorderingScene) return;

    const requestedNumber = Number(
      sceneNumberDrafts[scene.sceneId] ?? scene.sceneNumber
    );

    if (
      !Number.isInteger(requestedNumber) ||
      requestedNumber < 1 ||
      requestedNumber > scenes.length
    ) {
      setReorderSceneError(
        `Enter a whole number between 1 and ${scenes.length}.`
      );
      return;
    }

    if (requestedNumber === Number(scene.sceneNumber)) {
      resetSceneNumberDraft(scene.sceneId);
      setReorderSceneError('');
      return;
    }

    try {
      setIsReorderingScene(true);
      setReorderSceneError('');

      await reorderSceneApi(
        selectedProject.id,
        scene.sceneId,
        requestedNumber
      );

      const updatedScenes = await getScenes(selectedProject.id);
      setScenes(updatedScenes);
      setSceneNumberDrafts({});
      setProjects((current) =>
        current.map((project) =>
          project.id === selectedProject.id
            ? { ...project, scenes: updatedScenes.length }
            : project
        )
      );
      setApiStatus('AWS connected');
    } catch (error) {
      console.error('Unable to reorder scene:', error);
      setReorderSceneError(
        error.message || 'Unable to update the scene order. Please try again.'
      );
    } finally {
      setIsReorderingScene(false);
    }
  }

  // Create and save a scene through API Gateway and AWS Lambda.
  async function createScene(event) {
    event.preventDefault();

    if (!selectedProject || isCreatingScene) return;

    try {
      setIsCreatingScene(true);
      setSceneCreateError('');

      await createSceneApi(selectedProject.id, {
        sceneNumber: Number(sceneNumber),
        heading: sceneHeading.trim(),
        location: sceneLocation.trim(),
        timeOfDay: sceneTimeOfDay,
        description: sceneDescription.trim()
      });

      const updatedScenes = await getScenes(selectedProject.id);
      setScenes(updatedScenes);
      setSceneNumberDrafts({});
      setReorderSceneError('');
      setProjects((current) =>
        current.map((project) =>
          project.id === selectedProject.id
            ? { ...project, scenes: updatedScenes.length }
            : project
        )
      );

      setShowSceneModal(false);
      setApiStatus('AWS connected');
    } catch (error) {
      console.error('Unable to create scene:', error);
      setSceneCreateError(error.message || 'Unable to create scene.');
    } finally {
      setIsCreatingScene(false);
    }
  }

  // Create and save a new project through AWS.
  async function createProject(event) {
    event.preventDefault();

    if (!projectName.trim() || isCreating) return;

    try {
      setIsCreating(true);
      setCreateError('');

      const result = await createProjectApi({
        title: projectName.trim(),
        projectType,
        description: ''
      });

      const newProject = {
        id: result.projectId,
        name: result.title,
        type: result.projectType,
        status: result.status,
        progress: 0,
        scenes: 0,
        color: 'green',
        description: result.description,
        createdAt: result.createdAt || ''
      };

      setProjects((current) => [...current, newProject]);

      setProjectName('');
      setProjectType('Short Film');
      setShowModal(false);
      setActivePage('My Projects');
      setApiStatus('AWS connected');
    } catch (error) {
      console.error('Unable to create project:', error);
      setCreateError(error.message || 'Unable to create project.');
    } finally {
      setIsCreating(false);
    }
  }

  function formatDate(dateString) {
    if (!dateString) return 'Not available';

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) return 'Not available';

    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  // Shared scene list used in the project overview and Scene Breakdown page.
  function renderSceneBreakdown() {
    return (
      <section
        className="panel"
        style={{ padding: '28px', marginTop: '24px' }}
      >
        <div className="panel-heading">
          <div>
            <h2>Scene Breakdown</h2>
            <p>
              {scenes.length} {scenes.length === 1 ? 'scene' : 'scenes'} in this
              production. Change a scene number and press Enter to reposition it.
            </p>
          </div>
          <button
            className="primary-button"
            onClick={openSceneModal}
            disabled={isLoadingScenes}
          >
            <span>＋</span> Add Scene
          </button>
        </div>

        {reorderSceneError && (
          <p role="alert" style={{ color: '#ff7777', marginTop: '16px' }}>
            {reorderSceneError}
          </p>
        )}

        {isLoadingScenes ? (
          <p style={{ marginTop: '24px' }}>Loading scenes from AWS...</p>
        ) : sceneLoadError ? (
          <div style={{ marginTop: '24px' }}>
            <p style={{ color: '#ff7777' }}>{sceneLoadError}</p>
            <button
              className="text-button"
              onClick={async () => {
                try {
                  setIsLoadingScenes(true);
                  setSceneLoadError('');
                  const updatedScenes = await getScenes(selectedProject.id);
                  setScenes(updatedScenes);
                  setSceneNumberDrafts({});
                  setReorderSceneError('');
                  setProjects((current) =>
                    current.map((project) =>
                      project.id === selectedProject.id
                        ? { ...project, scenes: updatedScenes.length }
                        : project
                    )
                  );
                } catch (error) {
                  setSceneLoadError(
                    error.message || 'Unable to retrieve scenes from AWS.'
                  );
                } finally {
                  setIsLoadingScenes(false);
                }
              }}
            >
              Try again →
            </button>
          </div>
        ) : scenes.length === 0 ? (
          <div
            style={{
              marginTop: '24px',
              padding: '28px',
              textAlign: 'center',
              border: '1px dashed rgba(255,255,255,0.16)',
              borderRadius: '12px'
            }}
          >
            <h3>No scenes yet</h3>
            <p style={{ lineHeight: '1.6' }}>
              Start breaking down your screenplay by adding the first scene.
            </p>
            <button
              className="primary-button"
              onClick={openSceneModal}
              style={{ marginTop: '12px' }}
            >
              ＋ Add First Scene
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '12px', marginTop: '24px' }}>
            {scenes.map((scene) => (
              <article
                key={scene.sceneId}
                style={{
                  padding: '18px 20px',
                  borderRadius: '12px',
                  background: 'rgba(255,255,255,0.035)',
                  border: '1px solid rgba(255,255,255,0.08)'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '16px',
                    flexWrap: 'wrap'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label
                        htmlFor={`scene-number-${scene.sceneId}`}
                        className="eyebrow"
                        style={{ margin: 0 }}
                      >
                        SCENE
                      </label>
                      <input
                        id={`scene-number-${scene.sceneId}`}
                        type="number"
                        min="1"
                        max={scenes.length}
                        step="1"
                        value={sceneNumberDrafts[scene.sceneId] ?? String(scene.sceneNumber)}
                        aria-label={`Scene number for ${scene.heading}`}
                        title="Change the number and press Enter to reorder"
                        onChange={(event) => {
                          setSceneNumberDrafts((current) => ({
                            ...current,
                            [scene.sceneId]: event.target.value
                          }));
                          if (reorderSceneError) setReorderSceneError('');
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            saveSceneNumber(scene);
                          } else if (event.key === 'Escape') {
                            resetSceneNumberDraft(scene.sceneId);
                            setReorderSceneError('');
                          }
                        }}
                        onFocus={(event) => event.target.select()}
                        disabled={
                          isReorderingScene ||
                          isUpdatingScene ||
                          isDeletingScene
                        }
                        style={{
                          width: '68px',
                          padding: '5px 7px',
                          border: '1px solid rgba(255,255,255,0.18)',
                          borderRadius: '6px',
                          background: 'rgba(255,255,255,0.06)',
                          color: 'inherit',
                          fontSize: '13px',
                          fontWeight: 600
                        }}
                      />
                      {isReorderingScene && (
                        <span style={{ fontSize: '11px', opacity: 0.7 }}>Saving...</span>
                      )}
                    </div>
                    <h3 style={{ margin: '8px 0' }}>{scene.heading}</h3>
                    <p style={{ margin: 0, opacity: 0.75 }}>
                      {scene.location} · {scene.timeOfDay}
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <span
                      style={{
                        padding: '6px 10px',
                        borderRadius: '20px',
                        background: 'rgba(255,255,255,0.08)',
                        fontSize: '12px'
                      }}
                    >
                      {scene.status}
                    </span>
                    <button
                      className="text-button"
                      onClick={() => openEditSceneModal(scene)}
                      disabled={isUpdatingScene || isDeletingScene || isReorderingScene}
                    >
                      Edit
                    </button>
                    <button
                      className="text-button"
                      onClick={() => openDeleteSceneModal(scene)}
                      disabled={isUpdatingScene || isDeletingScene || isReorderingScene}
                      style={{ color: '#ff7777' }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                {scene.description && (
                  <p style={{ margin: '14px 0 0', lineHeight: '1.6' }}>
                    {scene.description}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">P</div>
          <div>
            <h2>PRODUCTION<span>DESK</span></h2>
            <small>FILM MANAGEMENT</small>
          </div>
        </div>

        <div className="workspace">
          <div className="workspace-avatar">A</div>
          <div>
            <strong>Antidote Studios</strong>
            <small>Workspace</small>
          </div>
          <span className="workspace-arrow">⌄</span>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map((item) => (
            <button
              key={item.name}
              className={`nav-item ${
                activePage === item.name ? 'active' : ''
              }`}
              onClick={() => {
                setSelectedProject(null);
                setScenes([]);
                setDetailError('');
                setSceneLoadError('');
                setActivePage(item.name);
              }}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <span className="upgrade-icon">✦</span>
            <strong>Made for filmmakers.</strong>
            <p>Your productions, organized in one place.</p>
          </div>

          <button className="profile">
            <div className="profile-avatar">MK</div>
            <div>
              <strong>Studio Admin</strong>
              <small>Administrator</small>
            </div>
            <span>•••</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> {activePage}
            {selectedProject && (
              <>
                <span>/</span> {selectedProject.name}
              </>
            )}
          </div>

          <div className="topbar-right">
            <span className="online-indicator">
              <i /> {apiStatus}
            </span>
            <button className="notification">♧</button>
            <div className="top-avatar">MK</div>
          </div>
        </header>

        <div className="page-content">
          {/* INDIVIDUAL PROJECT OVERVIEW */}
          {activePage === 'Project Overview' ? (
            <section>
              {isLoadingDetails ? (
                <div className="panel" style={{ padding: '32px' }}>
                  <h2>Loading project...</h2>
                  <p>Retrieving project information from AWS.</p>
                </div>
              ) : detailError ? (
                <div className="panel" style={{ padding: '32px' }}>
                  <h2>Unable to open project</h2>
                  <p>{detailError}</p>
                  <button
                    className="primary-button"
                    onClick={returnToDashboard}
                  >
                    Back to Dashboard
                  </button>
                </div>
              ) : selectedProject ? (
                <>
                  <button
                    className="text-button"
                    onClick={returnToDashboard}
                    style={{ marginBottom: '24px' }}
                  >
                    ← Back to Dashboard
                  </button>

                  <section className="welcome-row">
                    <div>
                      <div className="eyebrow">PROJECT WORKSPACE</div>
                      <h1>{selectedProject.name}</h1>
                      <p>
                        {selectedProject.type} · {selectedProject.status}
                      </p>
                    </div>
                  </section>

                  <section className="stats-grid">
                    <div className="stat-card">
                      <div className="stat-top">
                        <span>PROJECT TYPE</span>
                        <span className="stat-icon purple">▤</span>
                      </div>
                      <strong style={{ fontSize: '20px' }}>
                        {selectedProject.type}
                      </strong>
                      <small>Production category</small>
                    </div>

                    <div className="stat-card">
                      <div className="stat-top">
                        <span>PROJECT STATUS</span>
                        <span className="stat-icon blue">◉</span>
                      </div>
                      <strong style={{ fontSize: '20px' }}>
                        {selectedProject.status}
                      </strong>
                      <small>Current production stage</small>
                    </div>

                    <div className="stat-card">
                      <div className="stat-top">
                        <span>SCENES</span>
                        <span className="stat-icon orange">▥</span>
                      </div>
                      <strong>{scenes.length}</strong>
                      <small>Scenes added so far</small>
                    </div>

                    <div className="stat-card">
                      <div className="stat-top">
                        <span>CREATED</span>
                        <span className="stat-icon green">▦</span>
                      </div>
                      <strong style={{ fontSize: '17px' }}>
                        {formatDate(selectedProject.createdAt)}
                      </strong>
                      <small>Project creation date</small>
                    </div>
                  </section>

                  {renderSceneBreakdown()}

                  <section
                    className="panel"
                    style={{ padding: '28px', marginTop: '24px' }}
                  >
                    <div className="panel-heading">
                      <div>
                        <h2>Project Information</h2>
                        <p>Details stored in your AWS database</p>
                      </div>
                    </div>

                    <div style={{ marginTop: '24px' }}>
                      <p style={{ marginBottom: '8px' }}>
                        <strong>Description</strong>
                      </p>
                      <p style={{ lineHeight: '1.7' }}>
                        {selectedProject.description ||
                          'No project description has been added yet.'}
                      </p>
                    </div>

                    <div style={{ marginTop: '24px' }}>
                      <p style={{ marginBottom: '8px' }}>
                        <strong>Project ID</strong>
                      </p>
                      <code style={{ overflowWrap: 'anywhere' }}>
                        {selectedProject.id}
                      </code>
                    </div>
                  </section>
                </>
              ) : null}
            </section>
          ) : activePage === 'Scene Breakdown' ? (
            <section>
              {selectedProject ? (
                <>
                  <button
                    className="text-button"
                    onClick={() => setSelectedProject(null)}
                    style={{ marginBottom: '24px' }}
                  >
                    ← All Projects
                  </button>
                  <section className="welcome-row">
                    <div>
                      <div className="eyebrow">SCENE BREAKDOWN</div>
                      <h1>{selectedProject.name}</h1>
                      <p>
                        {selectedProject.type} · Organize the scenes in this
                        production.
                      </p>
                    </div>
                  </section>
                  {renderSceneBreakdown()}
                </>
              ) : (
                <>
                  <section className="welcome-row">
                    <div>
                      <div className="eyebrow">PRODUCTION WORKSPACE</div>
                      <h1>Scene Breakdown</h1>
                      <p>Select a project to view and organize its scenes.</p>
                    </div>
                  </section>

                  <section className="panel" style={{ padding: '28px' }}>
                    <div className="panel-heading">
                      <div>
                        <h2>Your Productions</h2>
                        <p>Choose the production you want to work on.</p>
                      </div>
                    </div>

                    <div className="project-list" style={{ marginTop: '20px' }}>
                      {isLoading ? (
                        <p>Loading projects from AWS...</p>
                      ) : loadError ? (
                        <p>{loadError}</p>
                      ) : projects.length === 0 ? (
                        <p>No projects found. Create a project first.</p>
                      ) : (
                        projects.map((project) => (
                          <div className="project-row" key={project.id}>
                            <div className={`project-art ${project.color}`}>
                              {project.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="project-details">
                              <strong>{project.name}</strong>
                              <small>{project.type}</small>
                            </div>
                            <button
                              className="more-button"
                              aria-label={`Open scenes for ${project.name}`}
                              onClick={() =>
                                openProject(project.id, 'Scene Breakdown')
                              }
                            >
                              →
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                </>
              )}
            </section>
          ) : (
            /* MAIN DASHBOARD AND OTHER WORKSPACE PAGES */
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow">YOUR PRODUCTION WORKSPACE</div>
                  <h1>
                    {activePage === 'Overview'
                      ? 'Good evening.'
                      : activePage}
                  </h1>
                  <p>
                    {activePage === 'Overview'
                      ? 'Here is what is happening across your productions.'
                      : `Manage your ${activePage.toLowerCase()} in one place.`}
                  </p>
                </div>

                <button
                  className="primary-button"
                  onClick={() => {
                    setCreateError('');
                    setShowModal(true);
                  }}
                >
                  <span>＋</span> New Project
                </button>
              </section>

              <section className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    <span>ACTIVE PROJECTS</span>
                    <span className="stat-icon purple">▤</span>
                  </div>
                  <strong>
                    {projects.length.toString().padStart(2, '0')}
                  </strong>
                  <small>Across your workspace</small>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>TOTAL SCENES</span>
                    <span className="stat-icon blue">▥</span>
                  </div>
                  <strong>
                    {projects.reduce(
                      (total, project) => total + project.scenes,
                      0
                    )}
                  </strong>
                  <small>Across all projects currently loaded</small>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>SHOOTING DAYS</span>
                    <span className="stat-icon orange">▦</span>
                  </div>
                  <strong>04</strong>
                  <small>Scheduled this month</small>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>CREW MEMBERS</span>
                    <span className="stat-icon green">♙</span>
                  </div>
                  <strong>12</strong>
                  <small>Across all productions</small>
                </div>
              </section>

              <section className="content-grid">
                <div className="panel projects-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Active Productions</h2>
                      <p>Your current film projects</p>
                    </div>

                    <button
                      className="text-button"
                      onClick={() => setActivePage('My Projects')}
                    >
                      View all →
                    </button>
                  </div>

                  <div className="project-list">
                    {isLoading ? (
                      <p>Loading projects from AWS...</p>
                    ) : loadError ? (
                      <p>{loadError}</p>
                    ) : projects.length === 0 ? (
                      <p>No projects found. Create your first project.</p>
                    ) : (
                      projects.map((project) => (
                        <div className="project-row" key={project.id}>
                          <div className={`project-art ${project.color}`}>
                            {project.name.charAt(0).toUpperCase()}
                          </div>

                          <div className="project-details">
                            <strong>{project.name}</strong>
                            <small>
                              {project.type} · {project.scenes} scenes
                            </small>
                          </div>

                          <div className="project-progress">
                            <div className="progress-label">
                              <span>{project.status}</span>
                              <strong>{project.progress}%</strong>
                            </div>

                            <div className="progress-track">
                              <div
                                className={`progress-fill ${project.color}`}
                                style={{
                                  width: `${project.progress}%`
                                }}
                              />
                            </div>
                          </div>

                          <button
                            className="more-button"
                            aria-label={`Open ${project.name}`}
                            onClick={() => openProject(project.id)}
                          >
                            →
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="panel schedule-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Upcoming Schedule</h2>
                      <p>Next production activities</p>
                    </div>

                    <button
                      className="text-button"
                      onClick={() => setActivePage('Production Calendar')}
                    >
                      Calendar →
                    </button>
                  </div>

                  <div className="schedule-list">
                    <div className="schedule-item">
                      <div className="date-box">
                        <small>DEC</small>
                        <strong>12</strong>
                      </div>
                      <div>
                        <strong>Apartment Interior</strong>
                        <small>Tomorrow · Scene 04</small>
                        <small className="schedule-time">
                          9:00 AM – 5:00 PM
                        </small>
                      </div>
                    </div>

                    <div className="schedule-item">
                      <div className="date-box">
                        <small>DEC</small>
                        <strong>15</strong>
                      </div>
                      <div>
                        <strong>Location Scouting</strong>
                        <small>The Last Witness</small>
                        <small className="schedule-time">
                          10:00 AM – 1:00 PM
                        </small>
                      </div>
                    </div>

                    <div className="schedule-item">
                      <div className="date-box">
                        <small>DEC</small>
                        <strong>18</strong>
                      </div>
                      <div>
                        <strong>Production Meeting</strong>
                        <small>Tomorrow</small>
                        <small className="schedule-time">
                          2:00 PM – 3:00 PM
                        </small>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section className="bottom-panel">
                <div>
                  <div className="eyebrow">PRODUCTION DESK</div>
                  <h2>Every great film starts with a plan.</h2>
                  <p>
                    Bring your creative vision together.
                    We'll take care of the organization.
                  </p>
                </div>
                <div className="film-decoration">◉</div>
              </section>
            </>
          )}
        </div>
      </main>

      {/* CREATE PROJECT MODAL */}
      {showModal && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!isCreating) setShowModal(false);
          }}
        >
          <div
            className="modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h2>Create a project</h2>
                <p>Start organizing your next production.</p>
              </div>

              <button
                disabled={isCreating}
                onClick={() => setShowModal(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={createProject}>
              <label htmlFor="project-name">PROJECT NAME</label>
              <input
                id="project-name"
                autoFocus
                placeholder="Enter your film title"
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                required
                disabled={isCreating}
              />

              <label htmlFor="project-type">PROJECT TYPE</label>
              <select
                id="project-type"
                value={projectType}
                onChange={(event) => setProjectType(event.target.value)}
                disabled={isCreating}
              >
                <option>Short Film</option>
                <option>Feature Film</option>
                <option>Documentary</option>
                <option>Commercial</option>
                <option>Music Video</option>
                <option>Television Series</option>
              </select>

              {createError && (
                <p style={{ color: '#ff7777' }}>{createError}</p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setShowModal(false)}
                  disabled={isCreating}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={isCreating || !projectName.trim()}
                >
                  {isCreating ? 'Saving to AWS...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE SCENE MODAL */}
      {showSceneModal && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!isCreatingScene) setShowSceneModal(false);
          }}
        >
          <div
            className="modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h2>Add a scene</h2>
                <p>
                  Add a scene to {selectedProject?.name || 'this production'}.
                </p>
              </div>

              <button
                disabled={isCreatingScene}
                onClick={() => setShowSceneModal(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={createScene}>
              <label htmlFor="scene-number">SCENE NUMBER</label>
              <input
                id="scene-number"
                type="number"
                min="1"
                step="1"
                value={sceneNumber}
                onChange={(event) => setSceneNumber(event.target.value)}
                required
                disabled={isCreatingScene}
              />

              <label htmlFor="scene-heading">SCENE HEADING</label>
              <input
                id="scene-heading"
                placeholder="e.g. INT. APARTMENT - NIGHT"
                value={sceneHeading}
                onChange={(event) => setSceneHeading(event.target.value)}
                required
                disabled={isCreatingScene}
              />

              <label htmlFor="scene-location">LOCATION</label>
              <input
                id="scene-location"
                placeholder="e.g. Apartment"
                value={sceneLocation}
                onChange={(event) => setSceneLocation(event.target.value)}
                required
                disabled={isCreatingScene}
              />

              <label htmlFor="scene-time">TIME OF DAY</label>
              <select
                id="scene-time"
                value={sceneTimeOfDay}
                onChange={(event) => setSceneTimeOfDay(event.target.value)}
                disabled={isCreatingScene}
              >
                <option>Day</option>
                <option>Morning</option>
                <option>Afternoon</option>
                <option>Evening</option>
                <option>Night</option>
                <option>Dawn</option>
                <option>Dusk</option>
              </select>

              <label htmlFor="scene-description">DESCRIPTION</label>
              <textarea
                id="scene-description"
                rows="3"
                placeholder="Briefly describe what happens in this scene."
                value={sceneDescription}
                onChange={(event) => setSceneDescription(event.target.value)}
                disabled={isCreatingScene}
                style={{
                  width: '100%',
                  resize: 'vertical',
                  boxSizing: 'border-box'
                }}
              />

              {sceneCreateError && (
                <p style={{ color: '#ff7777' }}>{sceneCreateError}</p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setShowSceneModal(false)}
                  disabled={isCreatingScene}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={
                    isCreatingScene ||
                    !sceneNumber ||
                    Number(sceneNumber) < 1 ||
                    !sceneHeading.trim() ||
                    !sceneLocation.trim()
                  }
                >
                  {isCreatingScene ? 'Saving to AWS...' : 'Save Scene'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* DELETE SCENE CONFIRMATION MODAL */}
      {showDeleteSceneModal && sceneToDelete && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!isDeletingScene) {
              setShowDeleteSceneModal(false);
              setSceneToDelete(null);
              setDeleteSceneError('');
            }
          }}
        >
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <h2>Delete scene?</h2>
                <p>
                  This will permanently delete scene {sceneToDelete.sceneNumber}:
                  {' '}
                  {sceneToDelete.heading}
                </p>
              </div>
              <button
                type="button"
                disabled={isDeletingScene}
                onClick={() => {
                  setShowDeleteSceneModal(false);
                  setSceneToDelete(null);
                  setDeleteSceneError('');
                }}
              >
                ✕
              </button>
            </div>

            <p style={{ lineHeight: '1.6' }}>
              This action cannot be undone. Are you sure you want to delete this scene?
            </p>

            {deleteSceneError && (
              <p style={{ color: '#ff7777' }}>{deleteSceneError}</p>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="cancel-button"
                onClick={() => {
                  setShowDeleteSceneModal(false);
                  setSceneToDelete(null);
                  setDeleteSceneError('');
                }}
                disabled={isDeletingScene}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={confirmDeleteScene}
                disabled={isDeletingScene}
                style={{ background: '#a83232' }}
              >
                {isDeletingScene ? 'Deleting...' : 'Delete Scene'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT SCENE MODAL */}
      {showEditSceneModal && editingScene && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!isUpdatingScene) setShowEditSceneModal(false);
          }}
        >
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <h2>Edit scene</h2>
                <p>Update scene {editingScene.sceneNumber}.</p>
              </div>
              <button
                disabled={isUpdatingScene}
                onClick={() => setShowEditSceneModal(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={saveSceneChanges}>
              <label htmlFor="edit-scene-heading">SCENE HEADING</label>
              <input
                id="edit-scene-heading"
                value={editSceneHeading}
                onChange={(event) => setEditSceneHeading(event.target.value)}
                required
                disabled={isUpdatingScene}
              />

              <label htmlFor="edit-scene-location">LOCATION</label>
              <input
                id="edit-scene-location"
                value={editSceneLocation}
                onChange={(event) => setEditSceneLocation(event.target.value)}
                required
                disabled={isUpdatingScene}
              />

              <label htmlFor="edit-scene-time">TIME OF DAY</label>
              <select
                id="edit-scene-time"
                value={editSceneTimeOfDay}
                onChange={(event) => setEditSceneTimeOfDay(event.target.value)}
                disabled={isUpdatingScene}
              >
                <option>Day</option>
                <option>Morning</option>
                <option>Afternoon</option>
                <option>Evening</option>
                <option>Night</option>
                <option>Dawn</option>
                <option>Dusk</option>
              </select>

              <label htmlFor="edit-scene-description">DESCRIPTION</label>
              <textarea
                id="edit-scene-description"
                rows="3"
                value={editSceneDescription}
                onChange={(event) => setEditSceneDescription(event.target.value)}
                disabled={isUpdatingScene}
                style={{ width: '100%', resize: 'vertical', boxSizing: 'border-box' }}
              />

              <label htmlFor="edit-scene-status">SCENE STATUS</label>
              <select
                id="edit-scene-status"
                value={editSceneStatus}
                onChange={(event) => setEditSceneStatus(event.target.value)}
                disabled={isUpdatingScene}
              >
                <option>Planned</option>
                <option>In Progress</option>
                <option>Completed</option>
              </select>

              {editSceneError && (
                <p style={{ color: '#ff7777' }}>{editSceneError}</p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setShowEditSceneModal(false)}
                  disabled={isUpdatingScene}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={
                    isUpdatingScene ||
                    !editSceneHeading.trim() ||
                    !editSceneLocation.trim()
                  }
                >
                  {isUpdatingScene ? 'Saving changes...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default App;
