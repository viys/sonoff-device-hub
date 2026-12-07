/** HA connection and runtime-validated C1 response types. */

export interface Connection {
  connected: boolean;
  addEventListener(event: "ready" | "disconnected", listener: () => void): void;
  removeEventListener(event: "ready" | "disconnected", listener: () => void): void;
  subscribeEvents?(listener: () => void, eventType: string): Promise<() => Promise<void>>;
}

export interface HomeAssistant {
  language?: string;
  locale?: { language?: string };
  connection: Connection;
  callWS<T>(message: { type: string } & Record<string, unknown>): Promise<T>;
  fetchWithAuth(path: string): Promise<Response>;
}

export interface HubStatus {
  api_version: 1;
  app_version: string;
  readiness: "ready";
  capabilities: string[];
}
export interface DevicePanel {
  revision: string;
  device_id: string;
  command_scope: string;
  mount_id: string;
}
export type QuirkAction = "install" | "update" | "remove";
export interface QuirkStatus {
  extension_id: string;
  installed_version: string | null;
  available_version: string;
  legacy_installed: boolean;
  update_available: boolean;
  device_id: string;
  device_model: string;
  state: "idle" | "restart_required" | "rollback_restart_required" | "recovery_required" | "busy";
  operation_id: string | null;
}
export interface QuirkPlan {
  plan_id: string;
  action: QuirkAction;
  version: string;
  sha256: string;
  restart_required: true;
}
export interface Catalog {
  revision: number | null;
  freshness: "fresh" | "stale" | "missing";
  last_checked_at: string | null;
  generated_at: string | null;
  outcome: "idle" | "refreshing" | "updated" | "unchanged" | "error" | "rate_limited";
  safe_error: string | null;
}
export type MatchState = "compatible" | "unknown" | "incompatible";
export interface Device {
  id: string;
  name: string;
  model: string | null;
  integration: "zha" | "mqtt";
  state: MatchState;
  reasons: string[];
  compatible_count: number;
  update_available?: boolean;
}
export interface Blueprint {
  id: string;
  name: string;
  models: string[];
  publisher: string;
  license?: string | null;
  repository: string;
  test_only: boolean;
  selection: { version: string | null; state: "available" | "unknown" | "unavailable" | "revoked" };
}
export interface BlueprintDetail extends Blueprint {
  description: string;
  match?: { state: MatchState; reasons: string[] };
}
export type BlueprintAction = "install" | "update" | "restore" | "remove";
export interface BlueprintLifecycleStatus {
  installed_version: string | null;
  has_backup: boolean;
  recovery_required: boolean;
  recovery_operation: string | null;
}
export interface InstalledBlueprint {
  extension_id: string;
  installed_version: string | null;
}
export interface BlueprintPlan {
  plan_id: string;
  action: BlueprintAction;
  extension_id: string;
  target: string;
  version: string;
  sha256: string;
  references: number;
  reload_automations: boolean;
}
export interface BlueprintResult {
  operation_id: string;
  state: "succeeded" | "failed" | "rolled_back" | "recovery_required";
}
interface Page<T> {
  items: T[];
  next_cursor: string | null;
  inventory_revision: string;
  catalog_revision: number | null;
}

/** Recognize simple objects before inspecting any properties. */
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Accept only a string array as used by wire DTOs. */
function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** Keep untrusted or incomplete version contracts outside panel state. */
export function isHubStatus(value: unknown): value is HubStatus {
  return record(value) && value.api_version === 1 && value.readiness === "ready" &&
    typeof value.app_version === "string" && strings(value.capabilities) &&
    ["status", "catalog", "discovery", "diagnostics"].every((feature) => (value.capabilities as string[]).includes(feature));
}

/** Accept only a device binding and the digest used to build the fixed local module path. */
export function isDevicePanel(value: unknown): value is { panel: DevicePanel | null } {
  if (!record(value)) return false;
  const panel = value.panel;
  return panel === null || (record(panel) &&
    typeof panel.revision === "string" && /^[0-9a-f]{64}$/.test(panel.revision) &&
    typeof panel.mount_id === "string" && /^[0-9a-f]{32}$/.test(panel.mount_id) &&
    typeof panel.device_id === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(panel.device_id) &&
    typeof panel.command_scope === "string" && /^[a-z][a-z0-9_]{0,47}$/.test(panel.command_scope));
}

/** Validate the reviewed Quirk and its restorable lifecycle state. */
export function isQuirkStatus(value: unknown): value is { quirk: QuirkStatus | null } {
  if (!record(value)) return false;
  const item = value.quirk;
  return item === null || (record(item) && typeof item.extension_id === "string" &&
    typeof item.available_version === "string" && /^[a-f0-9]{40}$/.test(item.available_version) &&
    typeof item.legacy_installed === "boolean" && typeof item.update_available === "boolean" &&
    typeof item.device_id === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(item.device_id) &&
    typeof item.device_model === "string" && item.device_model.length > 0 &&
    (item.installed_version === null || typeof item.installed_version === "string") &&
    ["idle", "restart_required", "rollback_restart_required", "recovery_required", "busy"].includes(String(item.state)) &&
    (item.operation_id === null || (typeof item.operation_id === "string" && /^[a-f0-9]{32}$/.test(item.operation_id))));
}

/** Accept only a known action and the exact artifact displayed for approval. */
export function isQuirkPlan(value: unknown): value is QuirkPlan {
  return record(value) && typeof value.plan_id === "string" && /^[a-f0-9]{32}$/.test(value.plan_id) &&
    ["install", "update", "remove"].includes(String(value.action)) && typeof value.version === "string" &&
    typeof value.sha256 === "string" && /^[a-f0-9]{64}$/.test(value.sha256) && value.restart_required === true;
}

/** Validate the browsing state and safe timestamps. */
export function isCatalog(value: unknown): value is Catalog {
  return record(value) && (value.revision === null || Number.isSafeInteger(value.revision)) &&
    ["fresh", "stale", "missing"].includes(String(value.freshness)) &&
    ["idle", "refreshing", "updated", "unchanged", "error", "rate_limited"].includes(String(value.outcome)) &&
    (value.safe_error === null || typeof value.safe_error === "string") &&
    [value.last_checked_at, value.generated_at].every((time) =>
      time === null || (typeof time === "string" && Number.isFinite(Date.parse(time))));
}

/** Validate local device list entries. */
export function isDevice(value: unknown): value is Device {
  return record(value) && typeof value.id === "string" && typeof value.name === "string" &&
    (value.model === null || typeof value.model === "string") &&
    (value.integration === "zha" || value.integration === "mqtt") &&
    ["compatible", "incompatible", "unknown"].includes(String(value.state)) &&
    strings(value.reasons) && Number.isSafeInteger(value.compatible_count) &&
    Number(value.compatible_count) >= 0 &&
    (value.update_available === undefined || typeof value.update_available === "boolean");
}

/** Validate blueprint summaries, including the source shown as inert text. */
export function isBlueprint(value: unknown): value is Blueprint {
  return record(value) && typeof value.id === "string" && typeof value.name === "string" &&
    typeof value.publisher === "string" &&
    (value.license === undefined || value.license === null || typeof value.license === "string") &&
    typeof value.repository === "string" && typeof value.test_only === "boolean" &&
    strings(value.models) && record(value.selection) &&
    ["available", "unavailable", "unknown", "revoked"].includes(String(value.selection.state)) &&
    (value.selection.version === null || typeof value.selection.version === "string");
}

/** Validate detail data before allowing it into the detail region. */
export function isBlueprintDetail(value: unknown): value is BlueprintDetail {
  return record(value) && typeof value.description === "string" &&
    (value.match === undefined || (record(value.match) &&
      ["compatible", "incompatible", "unknown"].includes(String(value.match.state)) &&
      strings(value.match.reasons))) && isBlueprint(value);
}

/** Check lifecycle state without accepting any local file contents. */
export function isBlueprintLifecycle(value: unknown): value is BlueprintLifecycleStatus {
  return record(value) && (value.installed_version === null || typeof value.installed_version === "string") &&
    typeof value.has_backup === "boolean" && typeof value.recovery_required === "boolean" &&
    (value.recovery_operation === null || typeof value.recovery_operation === "string");
}

/** Accept a bounded list of locally owned blueprints. */
export function isInstalledBlueprints(value: unknown): value is { items: InstalledBlueprint[] } {
  return record(value) && Array.isArray(value.items) && value.items.length <= 33 &&
    value.items.every((item) => record(item) && typeof item.extension_id === "string" &&
      (item.installed_version === null || typeof item.installed_version === "string"));
}

/** Require a concrete target and digest for the explicit approval view. */
export function isBlueprintPlan(value: unknown): value is BlueprintPlan {
  return record(value) && typeof value.plan_id === "string" && /^[a-f0-9]{32}$/.test(value.plan_id) &&
    typeof value.action === "string" && ["install", "update", "restore", "remove"].includes(value.action) &&
    typeof value.extension_id === "string" && typeof value.target === "string" && typeof value.version === "string" &&
    typeof value.sha256 === "string" && /^[a-f0-9]{64}$/.test(value.sha256) &&
    Number.isSafeInteger(value.references) && typeof value.reload_automations === "boolean";
}

/** Reject responses with an indeterminate operation outcome. */
export function isBlueprintResult(value: unknown): value is BlueprintResult {
  return record(value) && typeof value.operation_id === "string" && typeof value.state === "string" &&
    ["succeeded", "failed", "rolled_back", "recovery_required"].includes(value.state);
}

/** Read a machine-safe HA error code without displaying native error text. */
export function errorCode(value: unknown): string | undefined {
  return record(value) && typeof value.code === "string" ? value.code : undefined;
}

/** Request one operation and use only its validated response. */
export async function call<T>(
  hass: HomeAssistant, command: string, validate: (value: unknown) => value is T,
  data: Record<string, unknown> = {},
): Promise<T> {
  const value = await hass.callWS<unknown>({ type: "sonoff_device_hub/" + command, ...data });
  if (!validate(value)) throw new Error("format");
  return value;
}

/** Get the complete cursor-bound list or restart once on concurrent edits. */
export async function list<T>(
  hass: HomeAssistant, command: "list_devices" | "list_extensions",
  isItem: (value: unknown) => value is T, filter: Record<string, unknown> = {},
): Promise<T[]> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const collected: T[] = [];
    const tokens = new Set<string>();
    let next: string | null = null;
    let binding: string | undefined;
    try {
      do {
        const page: Page<T> = await call(hass, command, (value): value is Page<T> =>
          record(value) && Array.isArray(value.items) && value.items.length <= 100 &&
          value.items.every(isItem) && (value.next_cursor === null || typeof value.next_cursor === "string") &&
          typeof value.inventory_revision === "string" &&
          (value.catalog_revision === null || Number.isSafeInteger(value.catalog_revision)),
        { ...filter, limit: 100, ...(next ? { cursor: next } : {}) });

        const revision = JSON.stringify([page.inventory_revision, page.catalog_revision]);
        if (binding !== undefined && binding !== revision) throw { code: "stale_cursor" };
        binding = revision;
        next = page.next_cursor;
        if (next !== null) {
          if (!page.items.length || tokens.has(next) || tokens.size >= 100) throw new Error("format");
          tokens.add(next);
        }
        collected.push(...page.items);
      } while (next);
      return collected;
    } catch (error) {
      if (attempt !== 0 || errorCode(error) !== "stale_cursor") throw error;
    }
  }
  throw new Error("format");
}
