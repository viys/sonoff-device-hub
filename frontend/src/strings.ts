/** English C1 UI labels. */

const en = {
  devices: "My Devices", blueprints: "Blueprints", title: "SONOFF Device Hub",
  panel: "Device Panels", panelLoading: "Loading device panel…", panelError: "Unable to open this device panel.",
  quirks: "ZHA Quirks", quirkInstall: "Install", quirkUpdate: "Update", quirkRemove: "Uninstall",
  quirkRecovery: "An interrupted Quirk change could not finish. Retry Install or Uninstall.",
  quirkBusy: "A different administrator or Quirk has a pending change.",
  quirkFailed: "The Quirk operation could not be completed.",
  quirkConflict: "A custom ZHA quirk already matches this device. Remove it from the custom quirks folder, then retry.",
  quirkNotInstalled: "Not installed",
  quirkInstalledVersion: "Status",
  quirkLegacy: "This older installation can be uninstalled.",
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
  installed: "Imported", installedVersion: "Imported path", blueprintTarget: "Blueprint path",
  approve: "Confirm", cancel: "Cancel",
  digest: "SHA-256",
  sourceUrl: "Source URL",
  import: "Import",
  updateInSettings: "Already imported. Update or remove it in Settings → Automations & Scenes → Blueprints.",
  removeInSettings: "Remove this blueprint in Home Assistant Blueprint settings.",
  blueprintFailed: "The blueprint could not be opened for import.",
  blueprintStale: "The catalog must be verified online before importing.",
} as const;

export type Label = keyof typeof en;
const translations = new Map<string, Record<Label, string>>([["en", en]]);

/** Choose a supported HA locale, falling back to the shipped English labels. */
export function labelsFor(language?: string): Record<Label, string> {
  const locale = language?.toLowerCase().replaceAll("_", "-");
  return (locale && (translations.get(locale) ?? translations.get(locale.split("-")[0]))) || en;
}
