/** English C1 UI labels. */

const en = {
  devices: "My Devices", supported: "Supported", blueprints: "Blueprints", title: "SONOFF Device Hub",
  backToDevices: "My Devices", backToSupported: "Supported",
  deviceSummary: "devices", supportedSummary: "models",
  inHome: "In home",
  noSupported: "No catalog models available.",
  updatesSummary: "updates available",
  quirks: "ZHA Quirks", quirkInstall: "Install", quirkUpdate: "Update", quirkRemove: "Uninstall",
  quirkRecovery: "An interrupted Quirk change could not finish. Retry Install or Uninstall.",
  quirkBusy: "A different administrator or Quirk has a pending change.",
  quirkFailed: "The Quirk operation could not be completed.",
  quirkConflict: "A custom ZHA quirk already matches this device. Remove it from the custom quirks folder, then retry.",
  quirkRestartRequired: "Custom quirks path was added to configuration.yaml. Restart Home Assistant, then Install again.",
  quirkConfigUnavailable: "Could not update configuration.yaml for ZHA custom quirks. Add custom_quirks_path under zha manually.",
  quirkNotInstalled: "Not installed",
  quirkInstalled: "Installed",
  quirkLegacy: "This older installation can be uninstalled.",
  loading: "Loading Device Hub…", reconnecting: "Reconnecting to Home Assistant…",
  error: "Unable to load Device Hub data.", retry: "Retry",
  moreActions: "More actions",
  download: "Download diagnostics", downloadError: "Unable to download diagnostics.",
  refresh: "Refresh catalog", refreshing: "Refreshing catalog…",
  refreshError: "Catalog refresh failed. Last verified data, when available, is still shown.",
  rateLimit: "Wait a moment before refreshing again.",
  fresh: "Catalog up to date", stale: "Cached catalog · stale", missing: "No verified catalog",
  freshnessError: "Catalog could not be refreshed.",
  lastChecked: "Last checked", generated: "Catalog generated", revision: "Revision", notAvailable: "Unavailable",
  deviceSearch: "Search devices…",
  noDevices: "No eligible SONOFF devices found.",
  noSearch: "No results for this search.",
  unknown: "Unknown",
  available: "Available",
  model: "Model", integration: "Integration",
  extensionCount: "extensions",
  updateAvailable: "Update available",
  synthetic: "Synthetic test metadata",
  installed: "Imported",
  approve: "Confirm", cancel: "Cancel",
  import: "Import",
  updateInSettings: "Already imported. Update or remove it in Settings → Automations & Scenes → Blueprints.",
  removeInSettings: "Remove this blueprint in Home Assistant Blueprint settings.",
  blueprintFailed: "The blueprint could not be opened for import.",
  blueprintStale: "The catalog must be verified online before importing.",
  dashboardCards: "Dashboard cards",
  installedCards: "Manage installed cards",
  noCards: "No cards installed by Hub.",
  cardFailed: "The card operation could not be completed.",
  cardExternal: "This card is already managed outside Hub.",
  cardConflict: "Dashboard resource or file ownership changed. Check Dashboard Resources.",
  cardWithdrawn: "This installed digest is blocked in the Extensions catalog.",
  cardYamlAdd: "Add this module under lovelace.resources and reload Dashboard resources.",
  cardYamlRemove: "Remove this resource from YAML and reload Dashboard resources.",
  cardCommunity: "Community contribution",
  cardContribute: "Contribution repository",
  cardSetup: "Reload the browser, then add this card on a Dashboard.",
  cardSetupDocs: "How to add cards",
} as const;

export type Label = keyof typeof en;
const translations = new Map<string, Record<Label, string>>([["en", en]]);

/** Choose a supported HA locale, falling back to the shipped English labels. */
export function labelsFor(language?: string): Record<Label, string> {
  const locale = language?.toLowerCase().replaceAll("_", "-");
  return (locale && (translations.get(locale) ?? translations.get(locale.split("-")[0]))) || en;
}
