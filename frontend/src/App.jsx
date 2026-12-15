import { useState, useEffect } from 'react';
import {
  getVisualBible,
  updateVisualBible,
  getProjects,
  getProject,
  createProject as createProjectApi,
  getScenes,
  createScene as createSceneApi,
  updateScene as updateSceneApi,
  deleteScene as deleteSceneApi,
  reorderScene as reorderSceneApi,
  getShots,
  createShot as createShotApi,
  updateShot as updateShotApi,
  deleteShot as deleteShotApi,
  reorderShot as reorderShotApi
} from './services/api';
import './App.css';

const navigation = [
  { name: 'Overview', icon: '@' },
  { name: 'My Projects', icon: '>' },
  { name: 'Scene Breakdown', icon: '-' },
  { name: 'Shot Lists', icon: '=' },
  { name: 'Storyboards', icon: '▧' },
  { name: 'Mood Boards', icon: '▦' },
  { name: 'Production Calendar', icon: '▦' },
  { name: 'Crew & Contacts', icon: '♙' },
  { name: 'Equipment', icon: '+' }
];

const projectColors = ['purple', 'blue', 'orange', 'green'];


const creativeFields = {"bible": ["visualStyle", "genre", "aspectRatio", "colorPalette", "lightingPhilosophy", "emotionalAtmosphere", "timePeriod", "visualInfluences", "productionDesign", "storyboardStyle", "additionalVisualDirection"], "scene": ["locationAppearance", "lightingDirection", "colorPalette", "emotionalTone", "characters", "characterAppearance", "wardrobe", "productionDesign", "weather", "visualAtmosphere", "additionalVisualDirection"], "shot": ["composition", "subjectPlacement", "lightingDirection", "depthOfField", "emotionalTone", "subjectAction", "facialExpression", "foregroundElements", "backgroundElements", "colorPalette", "additionalVisualDirection"]};
function creativeValues(type, source = {}) {
  return Object.fromEntries(creativeFields[type].map(key => [key, source?.[key] ?? (key === 'storyboardStyle' ? 'Black-and-white pencil sketch' : '')]));
}
function CreativeFields({ type, values, onChange, disabled, prefix }) {
  return <details className="creative-fields" open={type === 'bible' ? true : undefined}>
    <summary>{type === 'bible' ? 'Project visual identity' : 'Visual direction (optional)'}</summary>
    <p> {type === 'bible' ? 'Define the visual identity of this production.' : 'Leave fields blank to use applicable broader creative direction when storyboards are generated.'}</p>
    <div className="creative-grid">{creativeFields[type].map(key => <div key={key}>
      <label htmlFor={`${prefix}-${key}`}>{key.replace(/([A-Z])/g, ' $1').toUpperCase()}</label>
      <textarea id={`${prefix}-${key}`} rows={2} maxLength={5000} value={values[key] ?? ''} disabled={disabled} onChange={event => onChange(current => ({...current, [key]: event.target.value}))} />
    </div>)}</div>
  </details>;
}

function App() {
  const [bible, setBible] = useState(() => creativeValues("bible"));
  const [bibleBusy, setBibleBusy] = useState(false);
  const [bibleError, setBibleError] = useState("");
  const [bibleSaved, setBibleSaved] = useState("");
  const [showBible, setShowBible] = useState(false);
  const [bibleProjectId, setBibleProjectId] = useState("");
  const [sceneVisual, setSceneVisual] = useState({});
  const [editSceneVisual, setEditSceneVisual] = useState({});
  const [shotVisual, setShotVisual] = useState({});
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

  const [selectedShotSceneId, setSelectedShotSceneId] = useState('');
  const [shots, setShots] = useState([]);
  const [isLoadingShots, setIsLoadingShots] = useState(false);
  const [shotLoadError, setShotLoadError] = useState('');
  const [showShotModal, setShowShotModal] = useState(false);
  const [editingShot, setEditingShot] = useState(null);
  const [shotDescription, setShotDescription] = useState('');
  const [shotSize, setShotSize] = useState('Medium');
  const [shotCameraAngle, setShotCameraAngle] = useState('Eye Level');
  const [shotCameraMovement, setShotCameraMovement] = useState('Static');
  const [shotLens, setShotLens] = useState('');
  const [shotNotes, setShotNotes] = useState('');
  const [shotStatus, setShotStatus] = useState('Planned');
  const [isCreatingShot, setIsCreatingShot] = useState(false);
  const [shotCreateError, setShotCreateError] = useState('');
  const [shotNumberDrafts, setShotNumberDrafts] = useState({});
  const [shotToDelete, setShotToDelete] = useState(null);
  const [isMutatingShots, setIsMutatingShots] = useState(false);
  const [shotMutationError, setShotMutationError] = useState('');
  const shotBusy = isCreatingShot || isMutatingShots;

  const [showModal, setShowModal] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectType, setProjectType] = useState('Short Film');

  const [apiStatus, setApiStatus] = useState('Connecting to ProductionDesk...');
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
          scenes: null,
          color: projectColors[index % projectColors.length],
          description: project.description,
          createdAt: project.createdAt
        }));

        const projectsWithCounts = await Promise.all(formattedProjects.map(async project => {
          try {
            const projectScenes = await getScenes(project.id);
            return { ...project, scenes: projectScenes.length };
          } catch (error) {
            console.error('Unable to load scene count:', error);
            return project;
          }
        }));
        setProjects(projectsWithCounts);
        setApiStatus('Connected');
      } catch (error) {
        console.error('Unable to load projects:', error);
        setApiStatus('API connection failed');
        setLoadError('Unable to load projects from ProductionDesk. Please try again.');
      } finally {
        setIsLoading(false);
      }
    }

    loadProjects();
  }, []);

  // Load shots whenever the selected project or scene changes in Shot Lists.
  useEffect(() => {
    let isCurrentRequest = true;
    async function loadShots() {
      await Promise.resolve();
      if (!isCurrentRequest) return;
      setShotNumberDrafts({});
      setShotMutationError('');
      setShotToDelete(null);
      if (
        activePage !== 'Shot Lists' ||
        !selectedProject?.id ||
        !selectedShotSceneId
      ) {
        setShots([]);
        setIsLoadingShots(false);
        setShotLoadError('');
        return;
      }

      try {
        setIsLoadingShots(true);
        setShots([]);
        setShotLoadError('');
        const sceneShots = await getShots(
          selectedProject.id,
          selectedShotSceneId
        );

        if (isCurrentRequest) {
          setShots(sceneShots);
          setApiStatus('AWS connected');
        }
      } catch (error) {
        console.error('Unable to load shots:', error);
        if (isCurrentRequest) {
          setShots([]);
          setShotLoadError(error.message || 'Unable to retrieve shots from AWS.');
        }
      } finally {
        if (isCurrentRequest) setIsLoadingShots(false);
      }
    }

    loadShots();

    return () => {
      isCurrentRequest = false;
    };
  }, [activePage, selectedProject?.id, selectedShotSceneId]);

  // Load a project's details and its scenes from AWS.
  async function openProject(projectId, destinationPage = 'Project Overview') {
    try {
      setIsLoadingDetails(true);
      setDetailError('');
      setSceneLoadError('');
      setScenes([]);
      setSceneNumberDrafts({});
      setReorderSceneError('');
      setSelectedShotSceneId('');
      setShots([]);
      setShotLoadError('');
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
        if (destinationPage === 'Shot Lists') {
          setSelectedShotSceneId(projectScenes[0]?.sceneId || '');
        }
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
    setSelectedShotSceneId('');
    setShots([]);
    setShotLoadError('');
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
    setSceneVisual(creativeValues("scene"));
    setSceneHeading('');
    setSceneLocation('');
    setSceneTimeOfDay('Day');
    setSceneDescription('');
    setSceneCreateError('');
    setShowSceneModal(true);
  }

  // Open the edit form with the selected scene's current information.
  function openEditSceneModal(scene) {
    setEditSceneVisual(creativeValues("scene", scene.visualDirection));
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
        status: editSceneStatus,
        visualDirection: editSceneVisual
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
        description: sceneDescription.trim(),
        visualDirection: sceneVisual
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

  // Open the form for a new shot in the selected scene.
  function openShotModal() {
    setShotVisual(creativeValues("shot"));
    setEditingShot(null);
    setShotDescription('');
    setShotSize('Medium');
    setShotCameraAngle('Eye Level');
    setShotCameraMovement('Static');
    setShotLens('');
    setShotNotes('');
    setShotStatus('Planned');
    setShotCreateError('');
    setShowShotModal(true);
  }

  function openEditShotModal(shot) {
    setShotVisual(creativeValues("shot", shot.visualDirection));
    setEditingShot(shot);
    setShotDescription(shot.description || '');
    setShotSize(shot.shotSize || 'Medium');
    setShotCameraAngle(shot.cameraAngle || 'Eye Level');
    setShotCameraMovement(shot.cameraMovement || 'Static');
    setShotLens(shot.lens || '');
    setShotNotes(shot.notes || '');
    setShotStatus(shot.status || 'Planned');
    setShotCreateError('');
    setShowShotModal(true);
  }

  // Create or update a shot through API Gateway and AWS Lambda.
  async function createShot(event) {
    event.preventDefault();

    if (
      !selectedProject ||
      !selectedShotSceneId ||
      !shotDescription.trim() ||
      isCreatingShot
    ) return;

    try {
      setIsCreatingShot(true);
      setShotCreateError('');

      const shotData = {
        description: shotDescription.trim(),
        shotSize,
        cameraAngle: shotCameraAngle,
        cameraMovement: shotCameraMovement,
        lens: shotLens.trim(),
        notes: shotNotes.trim(),
        status: shotStatus,
        visualDirection: shotVisual
      };

      if (editingShot) {
        await updateShotApi(selectedProject.id, selectedShotSceneId, editingShot.shotId, shotData);
      } else {
        await createShotApi(selectedProject.id, selectedShotSceneId, shotData);
      }

      const updatedShots = await getShots(
        selectedProject.id,
        selectedShotSceneId
      );
      setShots(updatedShots);
      setShowShotModal(false);
      setEditingShot(null);
      setApiStatus('AWS connected');
    } catch (error) {
      console.error('Unable to save shot:', error);
      setShotCreateError(error.message || 'Unable to save shot.');
    } finally {
      setIsCreatingShot(false);
    }
  }

  function resetShotNumberDraft(shotId) {
    setShotNumberDrafts(current => {
      const next = { ...current };
      delete next[shotId];
      return next;
    });
  }

  async function mutateShot(shot, requestedNumber) {
    if (!selectedProject || !selectedShotSceneId || shotBusy || isLoadingShots) return;
    const deleting = requestedNumber === undefined;
    setIsMutatingShots(true);
    setShotMutationError('');
    let saved = false;
    try {
      if (deleting) {
        await deleteShotApi(selectedProject.id, selectedShotSceneId, shot.shotId);
      } else {
        await reorderShotApi(selectedProject.id, selectedShotSceneId, shot.shotId, requestedNumber);
      }
      saved = true;
      setShotToDelete(null);
      setShotNumberDrafts({});
      setShots(await getShots(selectedProject.id, selectedShotSceneId));
      setApiStatus('AWS connected');
    } catch (error) {
      if (saved) {
        setShotLoadError('Change saved, but the shot list could not be refreshed. Please try again.');
      } else {
        setShotMutationError(error.message || 'Unable to save shot changes.');
      }
    } finally {
      setIsMutatingShots(false);
    }
  }

  function saveShotNumber(shot) {
    const number = Number(shotNumberDrafts[shot.shotId] ?? shot.shotNumber);
    if (!Number.isInteger(number) || number < 1 || number > shots.length) {
      setShotMutationError(`Enter a whole number between 1 and ${shots.length}.`);
      return;
    }
    if (number === Number(shot.shotNumber)) {
      resetShotNumberDraft(shot.shotId);
      setShotMutationError('');
      return;
    }
    mutateShot(shot, number);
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

  async function openBible() {
    if (!selectedProject || bibleBusy) return;
    const id = selectedProject.id;
    setBibleProjectId(id);
    setShowBible(true);
    setBibleBusy(true);
    setBibleError('');
    setBibleSaved('');
    try {
      const data = await getVisualBible(id);
      setBible(creativeValues('bible', data.visualBible ?? data));
      setBibleSaved('Loaded');
    } catch (error) { setBibleError(error.message); }
    finally { setBibleBusy(false); }
  }
  async function saveBible(event) {
    event.preventDefault();
    if (bibleBusy || !bibleSaved) return;
    setBibleBusy(true);
    setBibleError('');
    try {
      await updateVisualBible(bibleProjectId, bible);
      setBibleSaved('Saved to AWS');
    } catch (error) { setBibleError(error.message); }
    finally { setBibleBusy(false); }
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
          <p role="alert" style={{ color: '#b91c1c', marginTop: '16px' }}>
            {reorderSceneError}
          </p>
        )}

        {isLoadingScenes ? (
          <p style={{ marginTop: '24px' }}>Loading scenes from AWS...</p>
        ) : sceneLoadError ? (
          <div style={{ marginTop: '24px' }}>
            <p style={{ color: '#b91c1c' }}>{sceneLoadError}</p>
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
              border: '1px dashed #cbd5e1',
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
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0'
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
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          background: '#ffffff',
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
                        background: '#e2e8f0',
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
                      style={{ color: '#b91c1c' }}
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

  // Render the Shot Lists workspace for the selected project and scene.
  function renderShotLists() {
    const selectedScene = scenes.find(
      (scene) => scene.sceneId === selectedShotSceneId
    );
    const completedCount = shots.filter((shot) => shot.status === 'Completed').length;
    const readyCount = shots.filter((shot) => shot.status === 'Ready').length;
    const plannedCount = shots.filter((shot) => shot.status === 'Planned').length;

    return (
      <section>
        {!selectedProject ? (
          <>
            <section className="welcome-row">
              <div>
                <div className="eyebrow">PRODUCTION WORKSPACE</div>
                <h1>Shot Lists</h1>
                <p>Select a production, then choose one of its scenes to see the shots saved for it.</p>
              </div>
            </section>

            <section className="panel" style={{ padding: '28px' }}>
              <div className="panel-heading">
                <div>
                  <h2>Your Productions</h2>
                  <p>Choose the production whose shot lists you want to manage.</p>
                </div>
              </div>

              <div className="project-list" style={{ marginTop: '20px' }}>
                {isLoading ? (
                  <p>Loading projects from AWS...</p>
                ) : loadError ? (
                  <p style={{ color: '#b91c1c' }}>{loadError}</p>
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
                        aria-label={`Open shot lists for ${project.name}`}
                        onClick={() => openProject(project.id, 'Shot Lists')}
                      >
                        →
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </>
        ) : (
          <>
            <button
              className="text-button"
              onClick={() => {
                setSelectedProject(null);
                setScenes([]);
                setSelectedShotSceneId('');
                setShots([]);
                setShotLoadError('');
              }}
              disabled={shotBusy}
              style={{ marginBottom: '24px' }}
            >
              ← All Projects
            </button>

            <section className="welcome-row">
              <div>
                <div className="eyebrow">SHOT LIST WORKSPACE</div>
                <h1>{selectedProject.name}</h1>
                <p>{selectedProject.type} · Plan the shots for each scene.</p>
              </div>
            </section>

            <section className="panel" style={{ padding: '24px', marginTop: '24px' }}>
              <div style={{ display: 'grid', gap: '10px', maxWidth: '620px' }}>
                <label htmlFor="shot-scene-selector">SELECT SCENE</label>
                {isLoadingScenes ? (
                  <p>Loading scenes from AWS...</p>
                ) : sceneLoadError ? (
                  <p style={{ color: '#b91c1c' }}>{sceneLoadError}</p>
                ) : scenes.length === 0 ? (
                  <div>
                    <p style={{ margin: 0 }}>This project does not have any scenes yet.</p>
                    <button
                      className="text-button"
                      onClick={() => setActivePage('Scene Breakdown')}
                      style={{ marginTop: '10px' }}
                    >
                      Go to Scene Breakdown →
                    </button>
                  </div>
                ) : (
                  <select
                    disabled={shotBusy}
                    id="shot-scene-selector"
                    value={selectedShotSceneId}
                    onChange={(event) => setSelectedShotSceneId(event.target.value)}
                    style={{ maxWidth: '100%' }}
                  >
                    {scenes.map((scene) => (
                      <option key={scene.sceneId} value={scene.sceneId}>
                        Scene {String(scene.sceneNumber).padStart(2, '0')} — {scene.heading}
                      </option>
                    ))}
                  </select>
                )}
                {selectedScene && (
                  <p style={{ margin: 0, opacity: 0.72, fontSize: '13px' }}>
                    {selectedScene.location} · {selectedScene.timeOfDay}
                    {selectedScene.description ? ` · ${selectedScene.description}` : ''}
                  </p>
                )}
              </div>
            </section>

            {selectedScene && (
              <>
                <section className="stats-grid" style={{ marginTop: '24px' }}>
                  <div className="stat-card">
                    <div className="stat-top">
                      <span>TOTAL SHOTS</span>
                      <span className="stat-icon purple">▤</span>
                    </div>
                    <strong>{isLoadingShots || shotLoadError ? '—' : shots.length}</strong>
                    <small>In this scene</small>
                  </div>
                  <div className="stat-card">
                    <div className="stat-top">
                      <span>PLANNED</span>
                      <span className="stat-icon blue">◷</span>
                    </div>
                    <strong>{isLoadingShots || shotLoadError ? '—' : plannedCount}</strong>
                    <small>Awaiting preparation</small>
                  </div>
                  <div className="stat-card">
                    <div className="stat-top">
                      <span>READY</span>
                      <span className="stat-icon orange">✓</span>
                    </div>
                    <strong>{isLoadingShots || shotLoadError ? '—' : readyCount}</strong>
                    <small>Ready to shoot</small>
                  </div>
                  <div className="stat-card">
                    <div className="stat-top">
                      <span>COMPLETED</span>
                      <span className="stat-icon green">▣</span>
                    </div>
                    <strong>{isLoadingShots || shotLoadError ? '—' : completedCount}</strong>
                    <small>Shots completed</small>
                  </div>
                </section>

                <section className="panel" style={{ padding: '28px', marginTop: '24px' }}>
                  <div className="panel-heading">
                    <div>
                      <h2>Scene Shot List</h2>
                      <p>
                        Scene {String(selectedScene.sceneNumber).padStart(2, '0')} · {selectedScene.heading}
                      </p>
                    </div>
                    <button
                      className="primary-button"
                      onClick={openShotModal}
                      disabled={isLoadingShots || shotBusy || !!shotLoadError}
                    >
                      <span>＋</span> Add Shot
                    </button>
                  </div>

                  <p style={{ fontSize: '12px', opacity: 0.75 }}>Change a shot number and press Enter to reorder. Press Escape to cancel.</p>
                  {shotMutationError && !shotToDelete && <p role="alert" style={{ color: '#b91c1c' }}>{shotMutationError}</p>}
                  {isMutatingShots && <p role="status">Saving shot changes...</p>}
                  {shotLoadError && (
                    <div style={{ marginTop: '20px' }}>
                      <p role="alert" style={{ color: '#b91c1c' }}>{shotLoadError}</p>
                      <button
                        className="text-button"
                        onClick={async () => {
                          try {
                            setIsLoadingShots(true);
                            setShotLoadError('');
                            const updatedShots = await getShots(
                              selectedProject.id,
                              selectedShotSceneId
                            );
                            setShots(updatedShots);
                          } catch (error) {
                            setShotLoadError(error.message || 'Unable to retrieve shots from AWS.');
                          } finally {
                            setIsLoadingShots(false);
                          }
                        }}
                      >
                        Try again →
                      </button>
                    </div>
                  )}

                  {isLoadingShots ? (
                    <p style={{ marginTop: '24px' }}>Loading shots from AWS...</p>
                  ) : shotLoadError ? null : shots.length === 0 ? (
                    <div
                      style={{
                        marginTop: '24px',
                        padding: '32px',
                        textAlign: 'center',
                        border: '1px dashed #cbd5e1',
                        borderRadius: '12px'
                      }}
                    >
                      <div style={{ fontSize: '30px', marginBottom: '10px' }}>🎬</div>
                      <h3>No shots planned for this scene yet</h3>
                      <p style={{ lineHeight: '1.6' }}>
                        Start building the visual plan by adding the first shot.
                      </p>
                      <button
                        className="primary-button"
                        onClick={openShotModal}
                        style={{ marginTop: '12px' }}
                      >
                        ＋ Add First Shot
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gap: '12px', marginTop: '24px' }}>
                      {shots.map((shot) => (
                        <article
                          key={shot.shotId}
                          style={{
                            padding: '20px',
                            borderRadius: '12px',
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0'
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
                            <div style={{ flex: '1 1 280px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <label className="eyebrow" style={{ margin: 0 }} htmlFor={`shot-number-${shot.shotId}`}>SHOT</label>
                                <input id={`shot-number-${shot.shotId}`} type="number" min="1" max={shots.length} step="1"
                                  value={shotNumberDrafts[shot.shotId] ?? String(shot.shotNumber)}
                                  aria-label={`Shot number for ${shot.description}`}
                                  disabled={shotBusy}
                                  onFocus={event => event.target.select()}
                                  onChange={event => {
                                    setShotNumberDrafts(current => ({ ...current, [shot.shotId]: event.target.value }));
                                    setShotMutationError('');
                                  }}
                                  onKeyDown={event => {
                                    if (event.key === 'Enter') { event.preventDefault(); saveShotNumber(shot); }
                                    if (event.key === 'Escape') { resetShotNumberDraft(shot.shotId); setShotMutationError(''); }
                                  }}
                                  style={{ width: '68px', padding: '5px 7px', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#ffffff', color: 'inherit', fontSize: '13px', fontWeight: 600 }}
                                />
                              </div>
                              <h3 style={{ margin: '8px 0', lineHeight: '1.4' }}>
                                {shot.description}
                              </h3>
                            </div>
                            <span
                              style={{
                                padding: '6px 10px',
                                borderRadius: '20px',
                                background: '#e2e8f0',
                                fontSize: '12px',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {shot.status}
                            </span>
                            <button
                              type="button"
                              className="text-button"
                              disabled={shotBusy}
                              onClick={() => openEditShotModal(shot)}
                            >
                              Edit
                            </button>
                            <button type="button" className="text-button" disabled={shotBusy} style={{ color: '#b91c1c' }} onClick={() => { setShotMutationError(''); setShotToDelete(shot); }}>Delete</button>
                          </div>

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                              gap: '12px',
                              marginTop: '16px'
                            }}
                          >
                            {[
                              ['SHOT SIZE', shot.shotSize],
                              ['CAMERA ANGLE', shot.cameraAngle],
                              ['MOVEMENT', shot.cameraMovement],
                              ['LENS', shot.lens]
                            ].map(([label, value]) => (
                              <div key={label}>
                                <div className="eyebrow" style={{ fontSize: '10px' }}>{label}</div>
                                <div style={{ marginTop: '5px', fontSize: '13px' }}>{value || 'Not specified'}</div>
                              </div>
                            ))}
                          </div>

                          {shot.notes && (
                            <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #e2e8f0' }}>
                              <div className="eyebrow" style={{ fontSize: '10px' }}>PRODUCTION NOTES</div>
                              <p style={{ margin: '6px 0 0', lineHeight: '1.6', opacity: 0.82 }}>{shot.notes}</p>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </>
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
            <h2>PRODUCTIONDESK</h2>
            <small>CINEMATOGRAPHY MANAGEMENT SYSTEM</small>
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
              disabled={shotBusy}
              className={`nav-item ${
                activePage === item.name ? 'active' : ''
              }`}
              onClick={() => {
                // Keep the current project and scene context when opening Shot Lists.
                // This lets filmmakers return to the shots they were already viewing.
                if (item.name === 'Shot Lists' && selectedProject) {
                  if (!selectedShotSceneId && scenes.length > 0) {
                    setSelectedShotSceneId(scenes[0].sceneId);
                  }
                } else {
                  setSelectedProject(null);
                  setScenes([]);
                  setSelectedShotSceneId('');
                  setShots([]);
                  setShotLoadError('');
                  setDetailError('');
                  setSceneLoadError('');
                }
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
                  <p>Retrieving project information.....</p>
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
                      <strong>{isLoadingScenes || sceneLoadError ? '—' : scenes.length}</strong>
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

                  <section className="panel" style={{marginTop: 24}}>
                    <div className="panel-heading"><div><h2>Visual Bible</h2><p>Define the creative direction for this production.</p></div><button className="primary-button" onClick={openBible}>Open Visual Bible</button></div>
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
          ) : activePage === 'Shot Lists' ? (
            renderShotLists()
          ) : !['Overview', 'My Projects'].includes(activePage) ? (
            <section className="panel" style={{ padding: '28px' }}>
              <h1>{activePage}</h1>
              <p>This workspace is not yet available.</p>
            </section>
          ) : (
            /* MAIN DASHBOARD AND OTHER WORKSPACE PAGES */
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow">YOUR PRODUCTION WORKSPACE</div>
                  <h1>
                    {activePage === 'Overview'
                      ? 'Production Overview'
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
                    <span>TOTAL PROJECTS</span>
                    <span className="stat-icon purple">▤</span>
                  </div>
                  <strong>
                    {isLoading || loadError ? '—' : projects.length.toString().padStart(2, '0')}
                  </strong>
                  <small>Across your workspace</small>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>TOTAL SCENES</span>
                    <span className="stat-icon blue">▥</span>
                  </div>
                  <strong>
                    {isLoading || loadError || projects.some(project => project.scenes === null)
                      ? '—'
                      : projects.reduce((total, project) => total + project.scenes, 0)}
                  </strong>
                  <small>Across all projects</small>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>SHOOTING DAYS</span>
                    <span className="stat-icon orange">▦</span>
                  </div>
                  <strong>—</strong>
                  <small>Calendar not yet available</small>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>CREW MEMBERS</span>
                    <span className="stat-icon green">♙</span>
                  </div>
                  <strong>—</strong>
                  <small>Crew management not yet available</small>
                </div>
              </section>

              <section className="content-grid">
                <div className="panel projects-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Productions</h2>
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
                              {project.type} · {project.scenes === null ? 'Scene count unavailable' : `${project.scenes} scenes`}
                            </small>
                          </div>

                          <div className="project-progress">
                            <div className="progress-label"><span>{project.status}</span></div>
                            <small>Progress not yet calculated</small>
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
                     <p>Production scheduling is not yet available.</p>
                   </div>
                </div>
              </section>

              <section className="bottom-panel">
                <div>
                  <div className="eyebrow">PRODUCTIONDESK</div>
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

      {showBible && <div className="modal-backdrop"><div className="modal creative-modal" role="dialog" aria-modal="true" aria-label="Visual Bible">
        <div className="modal-heading"><div><h2>Visual Bible</h2><p>Project-wide creative direction</p></div><button disabled={bibleBusy} onClick={() => setShowBible(false)}>Close</button></div>
        <form onSubmit={saveBible}>
          <CreativeFields type="bible" values={bible} onChange={setBible} disabled={bibleBusy || !bibleSaved} prefix="bible" />
          {bibleError && <p role="alert">{bibleError}</p>}
          {bibleSaved && <p role="status">{bibleSaved}</p>}
          <div className="modal-actions"><button type="button" className="cancel-button" disabled={bibleBusy} onClick={() => setShowBible(false)}>Close</button><button className="primary-button" disabled={bibleBusy || !bibleSaved}>{bibleBusy ? 'Working...' : 'Save Visual Bible'}</button></div>
        </form>
      </div></div>}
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
                <p style={{ color: '#b91c1c' }}>{createError}</p>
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

              <CreativeFields type="scene" values={sceneVisual} onChange={setSceneVisual} disabled={isCreatingScene} prefix="new-scene" />
              {sceneCreateError && (
                <p style={{ color: '#b91c1c' }}>{sceneCreateError}</p>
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
              This action permanently deletes this scene and all of its shots. It cannot be undone.
            </p>

            {deleteSceneError && (
              <p style={{ color: '#b91c1c' }}>{deleteSceneError}</p>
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

              <CreativeFields type="scene" values={editSceneVisual} onChange={setEditSceneVisual} disabled={isUpdatingScene} prefix="edit-scene" />
              {editSceneError && (
                <p style={{ color: '#b91c1c' }}>{editSceneError}</p>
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


      {/* DELETE SHOT CONFIRMATION MODAL */}
      {shotToDelete && (
        <div className="modal-backdrop" onClick={() => { if (!isMutatingShots) { setShotToDelete(null); setShotMutationError(''); } }}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-shot-title" onClick={event => event.stopPropagation()}>
            <div className="modal-heading">
              <div><h2 id="delete-shot-title">Delete shot?</h2><p>Shot {shotToDelete.shotNumber}: {shotToDelete.description}</p></div>
            </div>
            <p>This action cannot be undone. Remaining shots will be renumbered automatically.</p>
            {shotMutationError && <p role="alert" style={{ color: '#b91c1c' }}>{shotMutationError}</p>}
            <div className="modal-actions">
              <button type="button" className="cancel-button" disabled={isMutatingShots} onClick={() => { setShotToDelete(null); setShotMutationError(''); }}>Cancel</button>
              <button type="button" className="primary-button" style={{ background: '#a83232' }} disabled={isMutatingShots} onClick={() => mutateShot(shotToDelete)}>{isMutatingShots ? 'Deleting...' : 'Delete Shot'}</button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE SHOT MODAL */}
      {showShotModal && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!isCreatingShot) setShowShotModal(false);
          }}
        >
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <h2>{editingShot ? 'Edit shot' : 'Add a shot'}</h2>
                <p>{editingShot ? `Update shot ${editingShot.shotNumber}.` : `Add a camera setup to ${scenes.find((scene) => scene.sceneId === selectedShotSceneId)?.heading || 'this scene'}.`}</p>
              </div>
              <button
                type="button"
                disabled={isCreatingShot}
                onClick={() => setShowShotModal(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={createShot}>
              <label htmlFor="shot-description">SHOT DESCRIPTION</label>
              <textarea
                id="shot-description"
                rows="3"
                placeholder="Describe what the camera should capture."
                value={shotDescription}
                onChange={(event) => setShotDescription(event.target.value)}
                required
                disabled={isCreatingShot}
                style={{ width: '100%', resize: 'vertical', boxSizing: 'border-box' }}
              />

              <label htmlFor="shot-size">SHOT SIZE</label>
              <select
                id="shot-size"
                value={shotSize}
                onChange={(event) => setShotSize(event.target.value)}
                disabled={isCreatingShot}
              >
                {shotSize && !["Extreme Wide", "Wide", "Medium Wide", "Medium", "Medium Close-up", "Close-up", "Extreme Close-up", "Insert / Detail"].includes(shotSize) && <option>{shotSize}</option>}
                <option>Extreme Wide</option>
                <option>Wide</option>
                <option>Medium Wide</option>
                <option>Medium</option>
                <option>Medium Close-up</option>
                <option>Close-up</option>
                <option>Extreme Close-up</option>
                <option>Insert / Detail</option>
              </select>

              <label htmlFor="shot-camera-angle">CAMERA ANGLE</label>
              <select
                id="shot-camera-angle"
                value={shotCameraAngle}
                onChange={(event) => setShotCameraAngle(event.target.value)}
                disabled={isCreatingShot}
              >
                {shotCameraAngle && !["Eye Level", "High Angle", "Low Angle", "Overhead", "Dutch Angle", "POV"].includes(shotCameraAngle) && <option>{shotCameraAngle}</option>}
                <option>Eye Level</option>
                <option>High Angle</option>
                <option>Low Angle</option>
                <option>Overhead</option>
                <option>Dutch Angle</option>
                <option>POV</option>
              </select>

              <label htmlFor="shot-camera-movement">CAMERA MOVEMENT</label>
              <select
                id="shot-camera-movement"
                value={shotCameraMovement}
                onChange={(event) => setShotCameraMovement(event.target.value)}
                disabled={isCreatingShot}
              >
                {shotCameraMovement && !["Static", "Slow Push In", "Pan", "Tilt", "Dolly", "Tracking", "Handheld", "Crane", "Zoom"].includes(shotCameraMovement) && <option>{shotCameraMovement}</option>}
                <option>Static</option>
                <option>Slow Push In</option>
                <option>Pan</option>
                <option>Tilt</option>
                <option>Dolly</option>
                <option>Tracking</option>
                <option>Handheld</option>
                <option>Crane</option>
                <option>Zoom</option>
              </select>

              <label htmlFor="shot-lens">LENS / FOCAL LENGTH</label>
              <input
                id="shot-lens"
                placeholder="e.g. 24mm, 50mm, 85mm"
                value={shotLens}
                onChange={(event) => setShotLens(event.target.value)}
                disabled={isCreatingShot}
              />

              <label htmlFor="shot-status">SHOT STATUS</label>
              <select
                id="shot-status"
                value={shotStatus}
                onChange={(event) => setShotStatus(event.target.value)}
                disabled={isCreatingShot}
              >
                {shotStatus && !["Planned", "Ready", "Completed"].includes(shotStatus) && <option>{shotStatus}</option>}
                <option>Planned</option>
                <option>Ready</option>
                <option>Completed</option>
              </select>

              <label htmlFor="shot-notes">PRODUCTION NOTES</label>
              <textarea
                id="shot-notes"
                rows="3"
                placeholder="Lighting, blocking, performance, or other production notes."
                value={shotNotes}
                onChange={(event) => setShotNotes(event.target.value)}
                disabled={isCreatingShot}
                style={{ width: '100%', resize: 'vertical', boxSizing: 'border-box' }}
              />

              <p style={{ fontSize: '12px', opacity: 0.7 }}>
                Shot numbers are assigned automatically within each scene.
              </p>

              <CreativeFields type="shot" values={shotVisual} onChange={setShotVisual} disabled={isCreatingShot} prefix="shot" />
              {shotCreateError && (
                <p role="alert" style={{ color: '#b91c1c' }}>{shotCreateError}</p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setShowShotModal(false)}
                  disabled={isCreatingShot}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={isCreatingShot || !shotDescription.trim()}
                >
                  {isCreatingShot ? 'Saving...' : editingShot ? 'Save Changes' : 'Save Shot'}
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
