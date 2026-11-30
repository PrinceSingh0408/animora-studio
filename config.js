/* Animora Studio - settings that never change while the app runs.
   Every other file reads from here. */
window.Animora = window.Animora || {};

Animora.config = {
  appName: 'Animora Studio',
  tagline: 'From Imagination to Animation.',
  version: '0.2.0',
  patch: 2,
  patchName: 'Story Studio',

  // Version of the backup file layout. Raise it only if the layout changes.
  backupFormat: 2,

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
    { id: 'characters', label: 'Character Studio', patch: 3 },
    { id: 'voices',     label: 'Voice Studio',     patch: 4 },
    { id: 'scenes',     label: 'Scene Director',   patch: 5 },
    { id: 'animation',  label: 'Animation Studio', patch: 7 },
    { id: 'library',    label: 'Asset Library',    patch: 8 },
    { id: 'settings',   label: 'Settings',         route: '#/settings',  available: true }
  ]
};
