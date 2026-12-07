/** English C1 UI labels. */

const en = {
  devices: "My Devices", blueprints: "Blueprints", title: "SONOFF Device Hub",
  panel: "Device Panels", panelLoading: "Loading device panel…", panelError: "Unable to open this device panel.",
  quirks: "ZHA Quirks", quirkInstall: "Install Quirk", quirkUpdate: "Update Quirk", quirkRemove: "Remove Quirk",
  quirkReview: "Review Quirk change", quirkRollback: "Restore previous Quirk", quirkVerify: "Verify after restart",
  quirkRestart: "Restart Home Assistant to apply this change, then verify it here.",
  quirkRecovery: "An interrupted Quirk change requires recovery.",
  quirkBusy: "A different administrator or Quirk has a pending change.",
  quirkFailed: "The Quirk operation could not be completed.",
  quirkPending: "ZHA has not applied the expected Quirk state yet.",
  quirkRestoring: "Restore the Quirk state from before this change?",
  quirkNotInstalled: "Not installed",
  quirkLegacy: "This older installation has no verified commit. It can be uninstalled, but cannot be updated in place.",
  quirkDevice: "Target device",
  loading: "Loading Device Hub…", reconnecting: "Reconnecting to Home Assistant…",
  error: "Unable to load Device Hub data.", retry: "Retry",
  download: "Download diagnostics", downloadError: "Unable to download diagnostics.",
  refresh: "Refresh catalog", refreshing: "Refreshing catalog…",
  refreshError: "Catalog refresh failed. Last verified data, when available, is still shown.",
  rateLimit: "Wait a moment before refreshing again.",
  fresh: "Catalog up to date", stale: "Cached catalog · stale", missing: "No verified catalog",
  freshnessError: "Catalog could not be refreshed.",
  lastChecked: "Last checked", generated: "Catalog generated", revision: "Revision", notAvailable: "Unavailable",
  deviceSearch: "Search by device name or model", blueprintSearch: "Search by blueprint name or model",
  noDevices: "No eligible SONOFF devices found.", noBlueprints: "No blueprints in the verified catalog.",
  noSearch: "No results for this search.", selectDevice: "Select a device to view its matching blueprints.",
  selectBlueprint: "Select a blueprint to see details and compatibility.",
  compatible: "Compatible", incompatible: "Incompatible", unknown: "Unknown",
  available: "Available", unavailable: "No compatible release", revoked: "Release revoked",
  publisher: "Publisher", license: "License", source: "Source", models: "Supported models",
  version: "Available version", model: "Model", integration: "Integration", reasons: "Matching evidence",
  blueprintCount: "Compatible blueprints", extensionCount: "extensions",
  updateAvailable: "Update available", browseAll: "Browse all blueprints",
  synthetic: "Synthetic test metadata", deviceBlueprints: "Blueprints for this device",
  missing_evidence: "The device record is missing required matching evidence.",
  ambiguous_identity: "More than one curated identity matches the device record.",
  catalog_missing: "A verified catalog is needed to evaluate this device.",
  no_rule: "No curated model rule matches the device record.",
  no_blueprint: "No blueprint targets the matched model.",
  release_unavailable: "The matched model has no available release for this HA and Hub.",
  supported: "The device matches a curated model and an available release.",
  installed: "Installed", installedVersion: "Installed version", blueprintTarget: "Managed blueprint file",
  approval: "Review blueprint changes", approve: "Confirm changes", cancel: "Cancel",
  digest: "SHA-256", references: "Existing automation references",
  reloadWarning: "Home Assistant will reload its automation configuration and verify existing blueprint references.",
  install: "Install blueprint", update: "Update blueprint",
  restore: "Restore previous version", remove: "Remove blueprint",
  recover: "Review interrupted change",
  recoveryPrompt: "Restore the verified previous state of this blueprint?",
  blueprintSucceeded: "Home Assistant verified the blueprint change.",
  blueprintFailed: "The blueprint change could not be completed.",
  blueprintRolledBack: "The blueprint was restored to its previous state.",
  blueprintRecovery: "An interrupted change needs recovery before any further blueprint changes.",
  blueprintInUse: "An existing automation references this blueprint.",
  blueprintPlanChanged: "The catalog or local blueprint changed. Review a new plan.",
  blueprintStale: "The catalog must be verified online before installing or updating.",
} as const;

export type Label = keyof typeof en;
const translations = new Map<string, Record<Label, string>>([["en", en]]);

/** Choose a supported HA locale, falling back to the shipped English labels. */
export function labelsFor(language?: string): Record<Label, string> {
  const locale = language?.toLowerCase().replaceAll("_", "-");
  return (locale && (translations.get(locale) ?? translations.get(locale.split("-")[0]))) || en;
}
