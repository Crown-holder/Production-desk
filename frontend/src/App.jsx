
import { useState, useEffect } from 'react';
import { getProject } from './services/api';
import './App.css';

const initialProjects = [
  {
    id: 1,
    name: 'Tomorrow',
    type: 'Short Film',
    status: 'In Production',
    progress: 68,
    scenes: 12,
    color: 'purple',
  },
  {
    id: 2,
    name: 'The Last Witness',
    type: 'Feature Film',
    status: 'Pre-Production',
    progress: 32,
    scenes: 46,
    color: 'blue',
  },
  {
    id: 3,
    name: 'Untitled Documentary',
    type: 'Documentary',
    status: 'Development',
    progress: 15,
    scenes: 8,
    color: 'orange',
  },
];

const navigation = [
  { name: 'Overview', icon: '▦' },
  { name: 'My Projects', icon: '▤' },
  { name: 'Scene Breakdown', icon: '▥' },
  { name: 'Shot Lists', icon: '▧' },
  { name: 'Production Calendar', icon: '▦' },
  { name: 'Crew & Contacts', icon: '♙' },
  { name: 'Equipment', icon: '▣' },
];

function App() {
  const [projects, setProjects] = useState(initialProjects);
  const [activePage, setActivePage] = useState('Overview');
  const [showModal, setShowModal] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectType, setProjectType] = useState('Short Film');
  const [apiStatus, setApiStatus] = useState('Connecting to AWS...');

  useEffect(() => {
    let cancelled = false;

    async function loadProject() {
      try {
        const awsProject = await getProject('P001');

        if (cancelled) return;

        setProjects((currentProjects) =>
          currentProjects.map((project) =>
            project.name === 'Tomorrow'
              ? {
                  ...project,
                  name: awsProject.title,
                  type: awsProject.projectType,
                  status: awsProject.status,
                  description: awsProject.description,
                }
              : project
          )
        );

        setApiStatus('AWS connected');

      } catch (error) {
        console.error('Unable to load project:', error);

        if (!cancelled) {
          setApiStatus('API connection failed');
        }
      }
    }

    loadProject();

    return () => {
      cancelled = true;
    };
  }, []);


  function createProject(event) {
    event.preventDefault();

    if (!projectName.trim()) return;

    const newProject = {
      id: Date.now(),
      name: projectName.trim(),
      type: projectType,
      status: 'Development',
      progress: 0,
      scenes: 0,
      color: 'green',
    };

    setProjects((current) => [...current, newProject]);
    setProjectName('');
    setProjectType('Short Film');
    setShowModal(false);
    setActivePage('My Projects');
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
              className={`nav-item ${activePage === item.name ? 'active' : ''}`}
              onClick={() => setActivePage(item.name)}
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
          <section className="welcome-row">
            <div>
              <div className="eyebrow">YOUR PRODUCTION WORKSPACE</div>
              <h1>{activePage === 'Overview' ? 'Good evening.' : activePage}</h1>
              <p>
                {activePage === 'Overview'
                  ? 'Here is what is happening across your productions.'
                  : `Manage your ${activePage.toLowerCase()} in one place.`}
              </p>
            </div>
            <button className="primary-button" onClick={() => setShowModal(true)}>
              <span>＋</span> New Project
            </button>
          </section>

          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-top">
                <span>ACTIVE PROJECTS</span>
                <span className="stat-icon purple">▤</span>
              </div>
              <strong>{projects.length.toString().padStart(2, '0')}</strong>
              <small>Across your workspace</small>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>TOTAL SCENES</span>
                <span className="stat-icon blue">▥</span>
              </div>
              <strong>{projects.reduce((total, project) => total + project.scenes, 0)}</strong>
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
                {projects.map((project) => (
                  <div className="project-row" key={project.id}>
                    <div className={`project-art ${project.color}`}>
                      {project.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="project-details">
                      <strong>{project.name}</strong>
                      <small>{project.type} · {project.scenes} scenes</small>
                    </div>
                    <div className="project-progress">
                      <div className="progress-label">
                        <span>{project.status}</span>
                        <strong>{project.progress}%</strong>
                      </div>
                      <div className="progress-track">
                        <div
                          className={`progress-fill ${project.color}`}
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                    </div>
                    <button
                      className="more-button"
                      aria-label={`Open ${project.name}`}
                      onClick={() => setActivePage('My Projects')}
                    >
                      →
                    </button>
                  </div>
                ))}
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
                    <small className="schedule-time">9:00 AM – 5:00 PM</small>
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
                    <small className="schedule-time">10:00 AM – 1:00 PM</small>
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
                    <small className="schedule-time">2:00 PM – 3:00 PM</small>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="bottom-panel">
            <div>
              <div className="eyebrow">PRODUCTION DESK</div>
              <h2>Every great film starts with a plan.</h2>
              <p>Bring your creative vision together. We'll take care of the organization.</p>
            </div>
            <div className="film-decoration">◉</div>
          </section>
        </div>
      </main>

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <h2>Create a project</h2>
                <p>Start organizing your next production.</p>
              </div>
              <button onClick={() => setShowModal(false)}>✕</button>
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
              />

              <label htmlFor="project-type">PROJECT TYPE</label>
              <select
                id="project-type"
                value={projectType}
                onChange={(event) => setProjectType(event.target.value)}
              >
                <option>Short Film</option>
                <option>Feature Film</option>
                <option>Documentary</option>
                <option>Commercial</option>
                <option>Music Video</option>
                <option>Television Series</option>
              </select>

              <div className="modal-actions">
                <button type="button" className="cancel-button" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-button">
                  Create Project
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
