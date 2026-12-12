
import { useState, useEffect } from 'react';
import {
  getProjects,
  getProject,
  createProject as createProjectApi
} from './services/api';
import './App.css';

const navigation = [
  { name: 'Overview', icon: '▦' },
  { name: 'My Projects', icon: '▤' },
  { name: 'Scene Breakdown', icon: '▥' },
  { name: 'Shot Lists', icon: '▧' },
  { name: 'Production Calendar', icon: '▦' },
  { name: 'Crew & Contacts', icon: '♙' },
  { name: 'Equipment', icon: '▣' }
];

const projectColors = ['purple', 'blue', 'orange', 'green'];

function App() {
  const [projects, setProjects] = useState([]);
  const [activePage, setActivePage] = useState('Overview');

  const [selectedProject, setSelectedProject] = useState(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [detailError, setDetailError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectType, setProjectType] = useState('Short Film');

  const [apiStatus, setApiStatus] = useState('Connecting to AWS...');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [loadError, setLoadError] = useState('');

  // Load saved projects from AWS when the dashboard opens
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

  // Open an individual project and retrieve its details from AWS
  async function openProject(projectId) {
    try {
      setIsLoadingDetails(true);
      setDetailError('');
      setSelectedProject(null);
      setActivePage('Project Overview');

      const project = await getProject(projectId);

      setSelectedProject({
        id: project.projectId,
        name: project.title,
        type: project.projectType,
        status: project.status,
        description: project.description || '',
        createdAt: project.createdAt || ''
      });
    } catch (error) {
      console.error('Unable to load project details:', error);
      setDetailError(
        error.message || 'Unable to retrieve project details from AWS.'
      );
    } finally {
      setIsLoadingDetails(false);
    }
  }

  // Return to the main dashboard
  function returnToDashboard() {
    setSelectedProject(null);
    setDetailError('');
    setActivePage('Overview');
  }

  // Create and save a new project through AWS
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
                setDetailError('');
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

          {/* INDIVIDUAL PROJECT WORKSPACE */}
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
                      <strong>0</strong>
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

                  <section className="panel" style={{ padding: '28px', marginTop: '24px' }}>
                    <div className="panel-heading">
                      <div>
                        <h2>Production Sections</h2>
                        <p>Tools for organizing this production</p>
                      </div>
                    </div>

                    <p style={{ marginTop: '20px', lineHeight: '1.7' }}>
                      This is where we'll build the scene breakdown, shot
                      lists, production schedule, crew, and equipment
                      management for this individual project.
                    </p>
                  </section>
                </>
              ) : null}
            </section>
          ) : (

            /* MAIN DASHBOARD */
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
                  <small>Across all projects</small>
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
                <p style={{ color: '#ff7777' }}>
                  {createError}
                </p>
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
    </div>
  );
}

export default App;


