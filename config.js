/* Animora Studio - settings that never change while the app runs.
   Every other file reads from here. */
window.Animora = window.Animora || {};

// Extension points. Later patches add their own items here instead of editing old files.
Animora.hooks = {
  workspacePanels: [],   // async function(project) -> HTML for the project workspace page
  speakerSuggesters: []  // async function(projectId) -> list of speaker names for the script editor
};

Animora.config = {
  appName: 'Animora Studio',
  tagline: 'From Imagination to Animation.',
  version: '0.3.0',
  patch: 3,
  patchName: 'Character Studio',

  // Version of the backup file layout. Raise it only if the layout changes.
  backupFormat: 3,

  statuses: [
    { id: 'planning',    label: 'Planning' },
    { id: 'in_progress', label: 'In Progress' },
    { id: 'completed',   label: 'Completed' },
    { id: 'archived',    label: 'Archived' }
  ],

  // Menu items. "patch" tells which patch will make the module work.
  modules: [
    { id: 'dashboard',  label: 'Dashboard',        route: '#/dashboard', available: true },
    { id: 'projects',   label: 'Projects',         route: '#/projects',  available: true },
    { id: 'story',      label: 'Story Studio',     route: '#/story',     available: true },
    { id: 'characters', label: 'Character Studio', route: '#/characters', available: true },
    { id: 'voices',     label: 'Voice Studio',     patch: 4 },
    { id: 'scenes',     label: 'Scene Director',   patch: 5 },
    { id: 'animation',  label: 'Animation Studio', patch: 7 },
    { id: 'library',    label: 'Asset Library',    patch: 8 },
    { id: 'settings',   label: 'Settings',         route: '#/settings',  available: true }
  ]
};
