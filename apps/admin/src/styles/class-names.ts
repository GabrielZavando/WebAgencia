export const authClassNames = {
  successState:
    'flex min-h-screen flex-col items-center justify-center p-4 text-center',
  successIcon:
    'flex h-12 w-12 items-center justify-center mb-4 rounded-full bg-green-600',
  loginCard:
    'space-y-6 rounded-md border border-gray-300 bg-white p-8 shadow-sm sm:p-10',
  heading: 'text-3xl font-bold tracking-tighter text-gray-900',
  fieldGroup: 'space-y-2',
  fieldLabel:
    'block text-xs font-semibold uppercase tracking-wider text-gray-500',
  textInput:
    'w-full px-4 py-2 text-gray-900 rounded-md border border-gray-300 bg-transparent outline-none placeholder-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-60',
  fieldError: 'text-xs font-semibold text-red-600',
  formError:
    'p-3 text-sm font-semibold rounded-md border border-red-200 bg-red-50 text-red-700 form-error',
  submitButton:
    'w-full py-3 text-white font-semibold rounded-md bg-blue-600 transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60',
  spinner:
    'inline-block h-4 w-4 mr-2 rounded-full border-2 border-white border-t-transparent animate-spin',
} as const satisfies Record<string, string>;

export const dataTableClassNames = {
  loadingState: 'flex flex-col items-center justify-center py-12',
  errorState: 'flex flex-col items-center justify-center gap-4 py-12',
  destructiveAlert:
    'p-4 rounded-lg border border-destructive bg-destructive/10 text-destructive',
  emptyState: 'flex flex-col items-center justify-center gap-4 py-12',
  tableShell: 'rounded-xl border bg-card text-card-foreground shadow',
  dialogOverlay:
    'fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm',
  dialogCard:
    'mx-4 w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl',
  dialogTitle: 'mb-4 font-semibold text-text',
  dialogText: 'mb-6 text-sm text-text-secondary',
  dialogActions: 'flex justify-end gap-2',
} as const satisfies Record<string, string>;

export const sidebarClassNames = {
  sidebar: [
    'fixed',
    'inset-y-0',
    'left-0',
    'z-40',
    'flex',
    'w-64',
    '-translate-x-full',
    'flex-col',
    'border-r',
    'border-border',
    'bg-surface',
    'transition-transform',
    'duration-200',
    'lg:translate-x-0',
  ].join(' '),
  sidebarHeader: 'flex h-16 items-center gap-2 border-b border-border px-4',
  brandIcon: 'flex size-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground',
  brandText: 'flex flex-col leading-tight',
  brandTitle: 'text-sm font-semibold text-text',
  brandSubtitle: 'text-xs text-text-muted',
  nav: 'flex-1 space-y-1 overflow-y-auto p-3',
  linkBase: [
    'flex',
    'items-center',
    'gap-3',
    'rounded-md',
    'px-3',
    'py-2',
    'text-sm',
    'transition-colors',
  ].join(' '),
  linkActive: 'bg-primary/10 font-medium text-primary',
  linkInactive: 'text-text-secondary hover:bg-surface-secondary hover:text-text',
  linkDisabled: 'flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-sm text-text-muted',
  logoutButton:
    'flex items-center gap-3 w-full px-3 py-2 text-sm rounded-md text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text',
  linkIcon: 'size-16',
  linkLabelSoon: 'ml-auto text-[10px] uppercase tracking-wide',
  footer: 'border-t border-border p-3',
  footerText: 'text-xs text-text-muted',
} as const satisfies Record<string, string>;

export const articleFormClassNames = {
  loadingState: 'flex flex-col items-center justify-center py-12',
  destructiveAlert:
    'p-4 rounded-lg border border-destructive bg-destructive/10 text-destructive',
  fieldGroup: 'space-y-2',
  responsiveGrid: 'grid gap-4 sm:grid-cols-2',
  mutedText: 'text-xs text-text-muted',
  excerptTextarea:
    'w-full px-3 py-2 text-sm text-text-secondary rounded-md border border-input bg-surface-secondary',
  select:
    'h-9 w-full px-3 py-1 text-sm text-text rounded-md border border-input bg-transparent shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
  editor:
    'min-h-[240px] w-full p-4 text-text rounded-md border border-border bg-surface focus:outline-none tiptap-content',
  coverRow: 'flex items-start gap-3',
  coverPreview: 'h-24 w-40 rounded-md border border-border object-cover',
  coverPlaceholder:
    'flex h-24 w-40 items-center justify-center rounded-md border border-border bg-surface-secondary text-center text-xs text-text-muted',
  coverActions: 'flex flex-col gap-2',
} as const satisfies Record<string, string>;

export const profileFormClassNames = {
  container: 'mx-auto max-w-2xl space-y-6',
  heading: 'text-2xl font-semibold text-text',
  fieldGroup: 'space-y-2',
  mutedText: 'text-xs text-text-muted',
  fieldError: 'text-xs text-destructive',
  state: 'flex flex-col items-center justify-center gap-4 py-12',
  destructiveAlert:
    'p-4 rounded-lg border border-destructive bg-destructive/10 text-destructive',
  successAlert:
    'p-4 rounded-lg border border-border bg-surface-secondary text-sm text-text',
  actions: 'flex justify-end gap-2',
  readOnlyInput: 'bg-surface-secondary text-text-muted',
  avatarRow: 'flex items-center gap-4',
  avatarPreview: 'size-16 rounded-full border border-border object-cover',
  avatarPlaceholder:
    'flex size-16 items-center justify-center rounded-full border border-border bg-surface-secondary text-xs text-text-muted',
} as const satisfies Record<string, string>;

export const mediaLibraryClassNames = {
  overlay:
    'fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm',
  panel:
    'mx-4 flex max-h-[85vh] w-full max-w-3xl flex-col rounded-xl border border-border bg-card p-4 shadow-xl',
  panelHeader: 'mb-3 flex items-start justify-between gap-4',
  panelTitle: 'font-semibold text-text',
  panelSubtitle: 'text-xs text-text-secondary',
  closeButton:
    'flex size-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text',
  filterBar: 'mb-3 flex gap-2',
  filterButton:
    'rounded-md border border-border px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-surface-secondary hover:text-text',
  filterButtonActive:
    'rounded-md border border-primary bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary',
  state: 'flex flex-col items-center justify-center gap-3 py-10 text-center',
  stateError:
    'flex flex-col items-center justify-center gap-3 py-10 text-center text-destructive',
  stateText: 'text-sm',
  grid: 'grid grid-cols-2 gap-3 sm:grid-cols-3',
  card:
    'flex flex-col overflow-hidden rounded-lg border border-border bg-card text-left transition-colors hover:border-primary',
  thumbnail: 'flex h-28 items-center justify-center bg-surface-secondary',
  thumbnailImage: 'h-full w-full object-cover',
  thumbnailIcon: 'size-10 text-text-muted',
  cardBody: 'border-t border-border p-2',
  fileName: 'truncate text-xs font-medium text-text',
  metaText: 'mt-1 text-[10px] text-text-muted',
  uploadError: 'mt-2 text-xs text-destructive',
  manageContainer:
    'flex w-full flex-col rounded-xl border border-border bg-card p-4',
  manageActions:
    'flex items-center justify-between gap-2 border-t border-border p-2',
  manageActionButton:
    'flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[10px] font-medium text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text disabled:cursor-not-allowed disabled:opacity-50',
  manageDeleteButton:
    'flex items-center gap-1 rounded-md border border-destructive/40 px-2 py-1 text-[10px] font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-50',
  manageConfirmBar:
    'flex items-center justify-between gap-2 border-t border-destructive/30 bg-destructive/5 p-2',
  manageConfirmText: 'text-[10px] text-destructive',
  manageSoonBadge:
    'rounded-full bg-surface-secondary px-1.5 py-0.5 text-[9px] font-medium text-text-muted',
  manageDeleteError: 'mt-2 text-xs text-destructive',
} as const satisfies Record<string, string>;
