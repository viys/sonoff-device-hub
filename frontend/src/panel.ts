import { LitElement, css, html, type PropertyValues } from "lit";

import {
  call, errorCode, isBlueprint, isBlueprintDetail, isBlueprintLifecycle, isBlueprintPlan, isBlueprintResult,
  isCatalog, isDevice, isDevicePanel, isHubStatus, isInstalledBlueprints, isQuirkPlan, isQuirkStatus, list,
  type Blueprint, type BlueprintAction, type BlueprintDetail, type BlueprintLifecycleStatus, type BlueprintPlan,
  type Catalog, type Connection, type Device, type DevicePanel,
  type HomeAssistant, type HubStatus, type InstalledBlueprint, type QuirkAction, type QuirkPlan, type QuirkStatus,
} from "./api";
import { labelsFor, type Label } from "./strings";

type Page = "devices" | "blueprints" | "quirks" | "panel";
type Show = "loading" | "ready" | "reconnecting" | "error";
type PanelAction = "read" | "prepare" | "approve";
type EmbeddedPanel = HTMLElement & {
  context: {
    api: 1;
    deviceId: string;
    invoke: (action: PanelAction, fields: Record<string, unknown>) => Promise<unknown>;
  };
};

class DeviceHubPanel extends LitElement {
  static properties = {
    hass: { attribute: false },
    show: { state: true }, page: { state: true }, query: { state: true },
    hub: { state: true }, catalog: { state: true },
    devices: { state: true }, blueprints: { state: true },
    device: { state: true }, details: { state: true }, deviceMatches: { state: true },
    requestedBlueprint: { state: true }, blueprintDevice: { state: true },
    announcement: { state: true }, refreshing: { state: true },
    lifecycle: { state: true }, blueprintPlan: { state: true }, blueprintBusy: { state: true },
    installed: { state: true }, managedOnly: { state: true },
    devicePanel: { state: true }, embeddedPanel: { state: true }, panelError: { state: true },
    quirk: { state: true }, quirkPlan: { state: true }, quirkWorking: { state: true }, quirkError: { state: true },
  };

  static styles = css`
    :host {
      --hub-surface: var(--card-background-color, var(--primary-background-color));
      --hub-edge: var(--divider-color, #8887);
      --hub-ink: var(--primary-text-color, #213040);
      --hub-secondary: var(--secondary-text-color, #5c6b79);
      --hub-accent: var(--primary-color, #1975a1);
      display: block;
      min-height: 100%;
      color: var(--hub-ink);
      background: var(--primary-background-color);
      line-height: 1.5;
    }

    main { box-sizing: border-box; max-width: 72rem; margin: auto; padding: clamp(1rem, 3vw, 2.5rem); }
    h1, h2, h3, p { margin: 0; }
    h1 { font-size: clamp(1.45rem, 3vw, 2rem); line-height: 1.2; font-weight: 620; }
    h2 { font-size: 1.15rem; font-weight: 600; }
    h3 { font-size: 1rem; margin: 1.2rem 0 0.35rem; }
    header, .actions, .catalog-meta { display: flex; flex-wrap: wrap; gap: 0.55rem 1rem; }
    header { align-items: flex-start; justify-content: space-between; }
    .actions { align-items: center; }
    .version, .muted, dt, .catalog-meta { color: var(--hub-secondary); }
    .version { display: block; margin-block: 0.25rem; }

    button, input {
      font: inherit;
      color: inherit;
      box-sizing: border-box;
      border-radius: 0.45rem;
    }
    button {
      min-height: 2.75rem;
      padding: 0.45rem 0.75rem;
      background: var(--hub-surface);
      border: 1px solid var(--hub-edge);
      text-align: start;
      cursor: pointer;
    }
    button:hover:not(:disabled) { border-color: var(--hub-accent); }
    button:disabled { opacity: 0.6; cursor: wait; }
    button:focus-visible, input:focus-visible { outline: 2px solid var(--hub-accent); outline-offset: 2px; }

    .catalog {
      margin-block: 1.2rem;
      border: 1px solid var(--hub-edge);
      border-inline-start: 3px solid var(--hub-accent);
      border-radius: 0.45rem;
      background: var(--hub-surface);
      padding: 0.8rem 1rem;
    }
    .catalog[data-state=stale], .catalog[data-state=missing] {
      border-inline-start-color: var(--warning-color, #c47817);
    }
    .catalog-meta { margin-top: 0.25rem; font-size: 0.9rem; }
    .notice { min-height: 1.6rem; margin-block: 0.35rem; }
    nav { display: flex; flex-wrap: wrap; gap: 0.35rem; border-bottom: 1px solid var(--hub-edge); }
    nav button { border: 0; background: transparent; border-radius: 0; border-bottom: 3px solid transparent; }
    nav button[aria-pressed=true] { border-bottom-color: var(--hub-accent); font-weight: 650; }

    .search { margin-block: 1rem; }
    .search label { display: block; font-weight: 550; }
    .search input {
      width: min(100%, 28rem);
      margin-top: 0.3rem;
      min-height: 2.65rem;
      border: 1px solid var(--hub-edge);
      background: var(--hub-surface);
      padding: 0.4rem 0.75rem;
    }
    .content { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 1rem; align-items: start; }
    .entries, .facts { margin: 0; padding: 0; }
    .entries { list-style: none; }
    .entries li { margin-block: 0 0.35rem; }
    .entry { width: 100%; display: flex; flex-wrap: wrap; gap: 0.25rem 0.75rem; justify-content: space-between; }
    .entry[aria-pressed=true] { border-color: var(--hub-accent); box-shadow: inset 2px 0 var(--hub-accent); }
    .entry b { display: block; }
    .entry span, aside, dd { min-width: 0; overflow-wrap: anywhere; }
    aside { padding: 1rem; border: 1px solid var(--hub-edge); border-radius: 0.6rem; background: var(--hub-surface); }
    aside p { margin-block: 0.65rem; }
    .facts div { padding-block: 0.35rem; border-bottom: 1px solid var(--hub-edge); }
    dd { margin: 0; }
    dt { font-size: 0.85rem; }
    .reasons { padding-inline-start: 1.15rem; }
    .fixture { font-size: 0.85rem; color: var(--hub-secondary); margin-top: 0.25rem; }
    @media (max-width: 690px) { .content { grid-template-columns: minmax(0, 1fr); } }
    @media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto; } }
  `;

  declare hass?: HomeAssistant;
  declare private show: Show;
  declare private page: Page;
  declare private query: string;
  declare private hub?: HubStatus;
  declare private catalog?: Catalog;
  declare private devices: Device[];
  declare private blueprints: Blueprint[];
  declare private device?: Device;
  declare private details?: BlueprintDetail;
  declare private deviceMatches: Blueprint[];
  declare private requestedBlueprint?: string;
  declare private blueprintDevice?: string;
  declare private announcement?: Label;
  declare private refreshing: boolean;
  declare private lifecycle?: BlueprintLifecycleStatus;
  declare private blueprintPlan?: BlueprintPlan;
  declare private blueprintBusy: boolean;
  declare private installed: InstalledBlueprint[];
  declare private managedOnly: boolean;
  declare private devicePanel?: DevicePanel;
  declare private embeddedPanel?: EmbeddedPanel;
  declare private panelError: boolean;
  declare private quirk?: QuirkStatus;
  declare private quirkPlan?: QuirkPlan | "rollback";
  declare private quirkWorking: boolean;
  declare private quirkError?: Label;
  private connection?: Connection;
  private unsubscribePanel?: () => Promise<void>;
  private panelRequest = 0;
  private panelOpen = 0;
  private sequence = 0;
  private selection = 0;
  private refreshMarker = 0;

  /** Initialize reactive state through Lit accessors. */
  constructor() {
    super();
    this.show = "loading";
    this.page = "devices";
    this.query = "";
    this.devices = [];
    this.blueprints = [];
    this.deviceMatches = [];
    this.refreshing = false;
    this.blueprintBusy = false;
    this.installed = [];
    this.managedOnly = false;
    this.panelError = false;
    this.quirkWorking = false;
  }

  /** Resume listening when HA reattaches the panel. */
  connectedCallback() {
    super.connectedCallback();
    this.syncConnection();
  }

  /** Remove HA listeners and invalidate outstanding work. */
  disconnectedCallback() {
    super.disconnectedCallback();
    this.syncConnection();
  }

  /** Rebind on connection replacement, without polling on HA state updates. */
  protected updated(changes: PropertyValues<this>) {
    if (changes.has("hass")) this.syncConnection();
  }

  /** Resolve all panel labels at one HA locale boundary. */
  private get text() {
    return labelsFor(this.hass?.locale?.language || this.hass?.language);
  }

  /** Attach to exactly one active HA connection. */
  private syncConnection() {
    const connection = this.isConnected ? this.hass?.connection : undefined;
    if (connection === this.connection) return;

    this.sequence += 1;
    this.selection += 1;
    this.refreshMarker += 1;
    this.refreshing = false;
    this.connection?.removeEventListener("ready", this.load);
    this.connection?.removeEventListener("disconnected", this.onDisconnect);
    void this.unsubscribePanel?.().catch(() => {});
    this.unsubscribePanel = undefined;
    this.clearDevicePanel();
    this.connection = connection;
    connection?.addEventListener("ready", this.load);
    connection?.addEventListener("disconnected", this.onDisconnect);
    if (connection) {
      void this.load();
      void connection.subscribeEvents?.(this.loadDevicePanel, "sonoff_device_hub_device_panel_changed").then((unsubscribe) => {
        if (connection === this.connection) {
          this.unsubscribePanel = unsubscribe;
          void this.loadDevicePanel();
        } else {
          void unsubscribe().catch(() => {});
        }
      }).catch(() => {});
    }
  }

  /** Drop old responses and announce a connection loss without stale status. */
  private onDisconnect = () => {
    this.sequence += 1;
    this.selection += 1;
    this.refreshMarker += 1;
    this.refreshing = false;
    this.clearDevicePanel();
    this.show = "reconnecting";
  };

  /** Load authenticated lists and status using bounded cursor pages. */
  private load = async () => {
    const hass = this.hass;
    if (!hass || !this.connection?.connected) {
      this.onDisconnect();
      return;
    }
    const sequence = ++this.sequence;
    this.selection += 1;
    if (this.show !== "ready") this.show = "loading";
    try {
      const hub = await call(hass, "get_status", isHubStatus);
      if (sequence !== this.sequence) return;
      let catalog = await call(hass, "get_catalog_status", isCatalog);
      // Join startup readiness without making a second catalog request.
      for (let count = 0; catalog.outcome === "refreshing" && count < 44; count += 1) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        if (sequence !== this.sequence) return;
        catalog = await call(hass, "get_catalog_status", isCatalog);
      }
      const [devices, blueprints, installed, quirks] = await Promise.all([
        list(hass, "list_devices", isDevice),
        list(hass, "list_extensions", isBlueprint),
        call(hass, "list_blueprint_installations", isInstalledBlueprints).catch(() => ({ items: [] })),
        call(hass, "get_quirk", isQuirkStatus).catch(() => ({ quirk: null })),
      ]);
      if (sequence !== this.sequence) return;
      this.hub = hub;
      this.catalog = catalog;
      this.devices = devices;
      this.blueprints = blueprints;
      this.installed = installed.items;
      this.quirk = quirks.quirk ?? undefined;
      this.quirkPlan = undefined;
      this.quirkWorking = false;
      this.quirkError = undefined;
      if (this.page === "quirks" && !this.quirk) this.setPage("devices");
      this.device = undefined;
      this.blueprintDevice = undefined;
      this.requestedBlueprint = undefined;
      this.details = undefined;
      this.managedOnly = false;
      this.lifecycle = undefined;
      this.blueprintPlan = undefined;
      this.deviceMatches = [];
      this.show = "ready";
      void this.loadDevicePanel();
    } catch {
      if (sequence === this.sequence) this.show = "error";
    }
  };

  /** Remove stale bindings when the connection or the reviewed mount disappears. */
  private clearDevicePanel() {
    this.panelRequest += 1;
    this.devicePanel = undefined;
    if (this.page === "panel") this.setPage("devices");
  }

  /** Re-read the active mount after lifecycle events without accepting URLs from the server. */
  private loadDevicePanel = async () => {
    if (!this.hass || !this.connection?.connected) return;
    const request = ++this.panelRequest;
    try {
      const { panel } = await call(this.hass, "get_device_panel", isDevicePanel);
      if (request !== this.panelRequest) return;
      if (panel?.revision === this.devicePanel?.revision && panel?.device_id === this.devicePanel?.device_id &&
          panel?.command_scope === this.devicePanel?.command_scope && panel?.mount_id === this.devicePanel?.mount_id) return;
      if (!panel) {
        this.clearDevicePanel();
        return;
      }
      this.devicePanel = panel;
      if (this.page === "panel") this.setPage("panel");
    } catch {
      if (request === this.panelRequest) this.clearDevicePanel();
    }
  };

  /** Instantiate only the currently approved digest under the fixed same-origin path. */
  private async openDevicePanel(panel: DevicePanel) {
    const open = ++this.panelOpen;
    try {
      const moduleUrl = `/api/sonoff_device_hub/device-panel/${panel.revision}/mount.js`;
      await import(/* @vite-ignore */ moduleUrl);
      if (open !== this.panelOpen || panel !== this.devicePanel || !this.hass) return;
      const tag = `sonoff-hub-device-panel-${panel.revision}`;
      if (!customElements.get(tag)) throw new Error("missing_device_panel");
      const element = document.createElement(tag) as EmbeddedPanel;
      element.context = Object.freeze({
        api: 1,
        deviceId: panel.device_id,
        // Only the active editor can call the three versioned operations for this device.
        invoke: async (action: PanelAction, fields: Record<string, unknown>) => {
          if (!this.hass || !this.connection?.connected || open !== this.panelOpen ||
              !["read", "prepare", "approve"].includes(action)) {
            throw new Error("device_panel_unavailable");
          }
          return this.hass.callWS({
            ...fields, type: `sonoff_device_hub/${panel.command_scope}/${action}`, device_id: panel.device_id,
          });
        },
      });
      this.embeddedPanel = element;
    } catch {
      if (open === this.panelOpen) this.panelError = true;
    }
  }

  /** Refresh the cached catalog, then read the verified browse state again. */
  private refresh = async () => {
    if (!this.hass || this.refreshing) return;
    const sequence = this.sequence;
    const marker = ++this.refreshMarker;
    this.refreshing = true;
    this.announcement = undefined;
    try {
      const status = await call(this.hass, "refresh_catalog", isCatalog);
      if (sequence !== this.sequence) return;
      this.announcement = status.outcome === "rate_limited" ? "rateLimit" :
        status.outcome === "error" ? "refreshError" : undefined;
      await this.load();
    } catch {
      if (sequence === this.sequence) this.announcement = "refreshError";
    } finally {
      if (marker === this.refreshMarker) this.refreshing = false;
    }
  };

  /** Request only the Hub's authenticated diagnostics, with a local Blob download. */
  private download = async () => {
    if (!this.hass) return;
    try {
      const response = await this.hass.fetchWithAuth("/api/sonoff_device_hub/diagnostics");
      if (!response.ok) throw new Error("download");
      const blob = await response.blob();
      if (blob.size > 256 * 1024 || !blob.type.includes("application/json")) throw new Error("format");
      const filename = /filename="(sonoff-device-hub-diagnostics-[0-9]{8}T[0-9]{6}Z\.json)"/
        .exec(response.headers.get("Content-Disposition") || "")?.[1];
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename || "sonoff-device-hub-diagnostics.json";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch {
      this.announcement = "downloadError";
    }
  };

  /** Switch real product views and clear the previous detail selection. */
  private setPage(page: Page) {
    this.selection += 1;
    this.panelOpen += 1;
    this.embeddedPanel = undefined;
    this.panelError = false;
    this.quirkPlan = undefined;
    this.quirkWorking = false;
    this.quirkError = undefined;
    this.page = page;
    this.query = "";
    this.requestedBlueprint = undefined;
    this.blueprintDevice = undefined;
    this.details = undefined;
    this.lifecycle = undefined;
    this.blueprintPlan = undefined;
    this.managedOnly = false;
    this.device = undefined;
    this.deviceMatches = [];
    if (page === "panel" && this.devicePanel) void this.openDevicePanel(this.devicePanel);
  }

  /** Review exact bytes before approving, or verify and recover a durable pending change. */
  private async changeQuirk(action: QuirkAction | "confirm" | "verify") {
    if (!this.hass || !this.quirk || this.quirkWorking) return;
    const selection = this.selection;
    const plan = this.quirkPlan;
    const operation = this.quirk.operation_id;
    if ((action === "confirm" && !plan) || ((action === "verify" || plan === "rollback") && !operation)) return;
    this.quirkWorking = true;
    this.quirkError = undefined;
    try {
      if (action === "install" || action === "update" || action === "remove") {
        const response = await call(this.hass, "prepare_quirk", isQuirkPlan, { action });
        if (selection === this.selection) this.quirkPlan = response;
        return;
      }
      const response = action === "confirm" && plan && plan !== "rollback" ?
        await call(this.hass, "approve_quirk", isQuirkStatus, { plan_id: plan.plan_id }) :
        await call(this.hass, action === "verify" ? "verify_quirk" : "rollback_quirk",
          isQuirkStatus, { operation_id: operation });
      if (selection !== this.selection) return;
      this.quirk = response.quirk ?? undefined;
      this.quirkPlan = undefined;
      if (!this.quirk) this.setPage("devices");
    } catch (error) {
      if (selection === this.selection) {
        this.quirkPlan = undefined;
        this.quirkError = errorCode(error) === "verification_pending" ? "quirkPending" : "quirkFailed";
      }
    } finally {
      if (selection === this.selection) this.quirkWorking = false;
    }
  }

  /** Present the selected reviewed Quirk, native restart requirement and explicit approvals. */
  private renderQuirk() {
    const item = this.quirk;
    if (!item) return null;
    const t = this.text;
    const plan = this.quirkPlan;
    const canStage = item.state === "idle" && !plan;
    const verify = item.state === "restart_required" || item.state === "rollback_restart_required";
    const labels = { install: t.quirkInstall, update: t.quirkUpdate, remove: t.quirkRemove };
    return html`
      <section aria-label=${t.quirks}>
        <h2>${item.extension_id}</h2>
        <dl class="facts">
          <div><dt>${t.quirkDevice}</dt><dd>${item.device_model} · ${item.device_id}</dd></div>
          <div><dt>${t.installedVersion}</dt><dd>${item.installed_version ?? t.quirkNotInstalled}</dd></div>
          <div><dt>${t.version}</dt><dd>${item.available_version}</dd></div>
        </dl>
        <p role="status" class="notice">${this.quirkError ? t[this.quirkError] : verify ? t.quirkRestart :
          item.state === "recovery_required" ? t.quirkRecovery : item.state === "busy" ? t.quirkBusy : ""}</p>
        <div class="actions">
          ${canStage && !item.installed_version ?
            html`<button ?disabled=${this.quirkWorking} @click=${() => this.changeQuirk("install")}>${t.quirkInstall}</button>` : null}
          ${canStage && item.installed_version && item.installed_version !== item.available_version ?
            html`<button ?disabled=${this.quirkWorking} @click=${() => this.changeQuirk("update")}>${t.quirkUpdate}</button>` : null}
          ${canStage && item.installed_version ?
            html`<button ?disabled=${this.quirkWorking} @click=${() => this.changeQuirk("remove")}>${t.quirkRemove}</button>` : null}
          ${!plan && verify ?
            html`<button ?disabled=${this.quirkWorking} @click=${() => this.changeQuirk("verify")}>${t.quirkVerify}</button>` : null}
          ${!plan && (item.state === "restart_required" || item.state === "recovery_required") ? html`
            <button ?disabled=${this.quirkWorking} @click=${() => { this.quirkPlan = "rollback"; }}>${t.quirkRollback}</button>
          ` : null}
        </div>
        ${plan ? html`
          <aside>
            <h3>${t.quirkReview}</h3>
            ${plan === "rollback" ? html`<p>${t.quirkRestoring}</p>` : html`
              <p>${labels[plan.action]} · ${plan.version}</p>
              <dl class="facts"><div><dt>${t.digest}</dt><dd>${plan.sha256}</dd></div></dl>
            `}
            <p>${t.quirkRestart}</p>
            <button ?disabled=${this.quirkWorking} @click=${() => this.changeQuirk("confirm")}>${t.approve}</button>
            <button ?disabled=${this.quirkWorking} @click=${() => { this.quirkPlan = undefined; }}>${t.cancel}</button>
          </aside>
        ` : null}
      </section>
    `;
  }

  /** Read the selected device's matching list from the backend. */
  private async openDevice(device: Device) {
    if (!this.hass) return;
    const selection = ++this.selection;
    this.device = device;
    this.deviceMatches = [];
    this.announcement = undefined;
    try {
      const matches = await list(this.hass, "list_extensions", isBlueprint, { device_id: device.id });
      if (selection === this.selection) this.deviceMatches = matches;
    } catch (error) {
      if (selection === this.selection) {
        this.announcement = "error";
        if (errorCode(error) === "not_found") await this.load();
      }
    }
  }

  /** Load blueprint details for the optional selected device. */
  private async openBlueprint(blueprint: Blueprint, deviceId?: string) {
    if (!this.hass) return;
    const selection = ++this.selection;
    this.page = "blueprints";
    this.requestedBlueprint = blueprint.id;
    this.blueprintDevice = deviceId;
    this.details = undefined;
    this.lifecycle = undefined;
    this.blueprintPlan = undefined;
    this.managedOnly = false;
    this.announcement = undefined;
    try {
      const details = await call(this.hass, "get_extension", isBlueprintDetail, {
        extension_id: blueprint.id, ...(deviceId ? { device_id: deviceId } : {}),
      });
      if (selection !== this.selection) return;
      this.details = details;
      if (!details.test_only) {
        const status = await call(this.hass, "get_blueprint_lifecycle", isBlueprintLifecycle, { extension_id: details.id });
        if (selection === this.selection) this.lifecycle = status;
      }
    } catch {
      if (selection === this.selection) this.announcement = "error";
    }
  }

  /** Open an owned blueprint even after the catalog has removed its metadata. */
  private async openInstalled(extensionId: string) {
    const catalogItem = this.blueprints.find((item) => item.id === extensionId);
    if (catalogItem) {
      await this.openBlueprint(catalogItem);
      return;
    }
    if (!this.hass) return;
    const selection = ++this.selection;
    this.requestedBlueprint = extensionId;
    this.details = undefined;
    this.blueprintPlan = undefined;
    this.lifecycle = undefined;
    this.managedOnly = true;
    try {
      const status = await call(this.hass, "get_blueprint_lifecycle", isBlueprintLifecycle, { extension_id: extensionId });
      if (selection === this.selection) this.lifecycle = status;
    } catch (error) {
      if (selection === this.selection) this.showBlueprintError(error);
    }
  }

  /** Ask the backend for an expiring plan and display it before any action. */
  private async prepareBlueprint(action: BlueprintAction) {
    if (!this.hass || !this.requestedBlueprint || this.blueprintBusy) return;
    const selection = this.selection;
    this.blueprintBusy = true;
    this.announcement = undefined;
    try {
      const plan = await call(this.hass, "prepare_blueprint", isBlueprintPlan, {
        extension_id: this.requestedBlueprint, action,
      });
      if (selection === this.selection) this.blueprintPlan = plan;
    } catch (error) {
      if (selection === this.selection) this.showBlueprintError(error);
    } finally {
      this.blueprintBusy = false;
    }
  }

  /** Run the approved operation once and refresh ownership after verification. */
  private async approveBlueprint(recovery = false) {
    const hass = this.hass;
    const plan = this.blueprintPlan;
    const recoveryId = this.lifecycle?.recovery_operation;
    const extensionId = this.requestedBlueprint;
    if (!hass || !extensionId || this.blueprintBusy || (recovery ? !recoveryId : !plan)) return;
    if (recovery && !window.confirm(this.text.recoveryPrompt)) return;
    const selection = this.selection;
    this.blueprintBusy = true;
    this.announcement = undefined;
    try {
      const result = recovery
        ? await call(hass, "recover_blueprint", isBlueprintResult, { operation_id: recoveryId })
        : await call(hass, "approve_blueprint", isBlueprintResult, {
          plan_id: plan?.plan_id, idempotency_key: Array.from(crypto.getRandomValues(new Uint8Array(16)),
            (byte) => byte.toString(16).padStart(2, "0")).join(""),
        });
      if (selection !== this.selection) return;
      this.blueprintPlan = undefined;
      this.announcement = ({
        succeeded: "blueprintSucceeded", failed: "blueprintFailed",
        rolled_back: "blueprintRolledBack", recovery_required: "blueprintRecovery",
      } as const)[result.state];
      const [status, installed] = await Promise.all([
        call(hass, "get_blueprint_lifecycle", isBlueprintLifecycle, { extension_id: extensionId }),
        call(hass, "list_blueprint_installations", isInstalledBlueprints),
      ]);
      if (selection === this.selection) {
        this.lifecycle = status;
        this.installed = installed.items;
      }
    } catch (error) {
      if (selection === this.selection) {
        this.blueprintPlan = undefined;
        this.showBlueprintError(error);
      }
    } finally {
      this.blueprintBusy = false;
    }
  }

  /** Translate lifecycle failure codes without displaying backend exception text. */
  private showBlueprintError(error: unknown) {
    const code = errorCode(error);
    this.announcement = code === "blueprint_in_use" ? "blueprintInUse" :
      code === "stale_catalog" ? "blueprintStale" :
      code === "plan_changed" || code === "plan_expired" ? "blueprintPlanChanged" :
      code === "recovery_required" ? "blueprintRecovery" : "blueprintFailed";
  }

  /** Render only allowed actions and the immutable plan awaiting consent. */
  private blueprintActions(item?: BlueprintDetail) {
    const state = this.lifecycle;
    const plan = this.blueprintPlan;
    const t = this.text;
    if (!state) return null;
    if (state.recovery_required) return html`<p>${t.blueprintRecovery}</p>${state.recovery_operation ?
      html`<button ?disabled=${this.blueprintBusy} @click=${() => this.approveBlueprint(true)}>${t.recover}</button>` : null}`;
    if (plan) return html`
      <h3>${t.approval}</h3>
      <dl class="facts">
        <div><dt>${t[plan.action]}</dt><dd>${plan.version}</dd></div>
        <div><dt>${t.blueprintTarget}</dt><dd>${plan.target}</dd></div>
        <div><dt>${t.digest}</dt><dd>${plan.sha256}</dd></div>
        <div><dt>${t.references}</dt><dd>${plan.references}</dd></div>
      </dl>
      ${plan.reload_automations ? html`<p>${t.reloadWarning}</p>` : null}
      <p class="actions">
        <button ?disabled=${this.blueprintBusy} @click=${() => this.approveBlueprint()}>${t.approve}</button>
        <button ?disabled=${this.blueprintBusy} @click=${() => { this.blueprintPlan = undefined; }}>${t.cancel}</button>
      </p>`;
    const version = state.installed_version;
    const available = item?.selection.version;
    const actions: BlueprintAction[] = version ? ["remove"] : [];
    if (state.has_backup) actions.unshift("restore");
    if (available && this.catalog?.freshness === "fresh" && (!version || this.isNewerVersion(available, version))) {
      actions.unshift(version ? "update" : "install");
    }
    return html`
      ${version ? html`<p>${t.installedVersion} ${version}</p>` : null}
      <p class="actions">${actions.map((action) => html`
        <button ?disabled=${this.blueprintBusy} @click=${() => this.prepareBlueprint(action)}>${t[action]}</button>
      `)}</p>`;
  }

  /** Compare the three numeric release components before offering an update. */
  private isNewerVersion(candidate: string, installed: string) {
    const left = candidate.split(".").map(Number);
    const right = installed.split(".").map(Number);
    const difference = left.findIndex((component, i) => component !== right[i]);
    return difference >= 0 && left[difference] > right[difference];
  }

  /** Format catalog dates in English. */
  private date(value: string | null) {
    if (!value) return this.text.notAvailable;
    return new Date(value).toLocaleString("en");
  }

  /** Translate safe matching reason codes without exposing raw backend errors. */
  private reasons(codes: string[]) {
    const text = this.text;
    return html`<ul class="reasons">${codes.map((code) =>
      html`<li>${Object.hasOwn(text, code) ? text[code as Label] : text.unknown}</li>`)}</ul>`;
  }

  /** Render the device details and the matching blueprint navigation. */
  private deviceDetail() {
    const t = this.text;
    if (!this.device) return html`<p class="muted">${t.selectDevice}</p>`;
    const device = this.device;
    return html`
      <h2>${device.name}</h2>
      <dl class="facts">
        <div><dt>${t.model}</dt><dd>${device.model ?? t.unknown}</dd></div>
        <div><dt>${t.integration}</dt><dd>ZHA</dd></div>
        <div><dt>${t.blueprintCount}</dt><dd>${device.compatible_count}</dd></div>
      </dl>
      <h3>${t.reasons}</h3>${this.reasons(device.reasons)}
      ${this.deviceMatches.length ? html`<h3>${t.deviceBlueprints}</h3>
        <ul class="entries">${this.deviceMatches.map((blueprint) => html`
          <li><button class="entry" @click=${() => this.openBlueprint(blueprint, device.id)}>
            ${blueprint.name}
          </button></li>`)}</ul>` : null}
    `;
  }

  /** Render inert catalog copy and matching details, without installer controls. */
  private blueprintDetail() {
    const t = this.text;
    if (this.managedOnly) return html`<h2>${this.requestedBlueprint}</h2>${this.blueprintActions()}`;
    if (!this.details) return html`<p class="muted">${this.requestedBlueprint && !this.announcement ? t.loading : t.selectBlueprint}</p>`;
    const item = this.details;
    return html`
      <h2>${item.name}</h2>
      ${item.test_only ? html`<div class="fixture">${t.synthetic}</div>` : null}
      <p>${item.description}</p>
      <dl class="facts">
        <div><dt>${t.version}</dt><dd>${item.selection.version ?? t[item.selection.state]}</dd></div>
        <div><dt>${t.publisher}</dt><dd>${item.publisher}</dd></div>
        <div><dt>${t.license}</dt><dd>${item.license}</dd></div>
        <div><dt>${t.source}</dt><dd>${item.repository}</dd></div>
        <div><dt>${t.models}</dt><dd>${item.models.join(", ")}</dd></div>
      </dl>
      ${item.match ? html`<h3>${t[item.match.state]}</h3>${this.reasons(item.match.reasons)}
        <button @click=${() => this.setPage("blueprints")}>${t.browseAll}</button>` : null}
      ${this.blueprintActions(item)}
    `;
  }

  /** Render product views in the single Hub route. */
  render() {
    const t = this.text;
    const catalog = this.catalog;
    const term = this.query.trim().toLowerCase();
    const deviceRows = this.devices.filter((item) =>
      [item.name, item.model ?? ""].some((text) => text.toLowerCase().includes(term)));
    const blueprintRows = this.blueprints.filter((item) =>
      [item.name, ...item.models].some((text) => text.toLowerCase().includes(term)));
    const ownedRows = this.installed.filter((item) => item.extension_id.toLowerCase().includes(term));
    return html`
      <main>
        <header>
          <div><h1>${t.title}</h1>${this.hub && this.show === "ready" ?
            html`<span class="version">${this.hub.app_version}</span>` : null}</div>
          ${this.show === "ready" ? html`<div class="actions">
            <button ?disabled=${this.refreshing} @click=${this.refresh}>${t.refresh}</button>
            <button @click=${this.download}>${t.download}</button>
          </div>` : null}
        </header>
        <div role="status" class="notice">
          ${this.show !== "ready" ? t[this.show] :
            this.refreshing ? t.refreshing : this.announcement ? t[this.announcement] : ""}
        </div>
        ${this.show === "error" ? html`<button @click=${this.load}>${t.retry}</button>` : null}
        ${this.show === "ready" && catalog ? html`
          <section class="catalog" data-state=${catalog.freshness} aria-live="polite">
            <strong>${t[catalog.freshness]}</strong>
            ${catalog.safe_error ? html`<p>${t.freshnessError}</p>` : null}
            <div class="catalog-meta">
              <span>${t.lastChecked} ${this.date(catalog.last_checked_at)}</span>
              <span>${t.generated} ${this.date(catalog.generated_at)}</span>
              ${catalog.revision !== null ? html`<span>${t.revision} ${catalog.revision}</span>` : null}
            </div>
            ${this.blueprints.some((item) => item.test_only) ? html`<div class="fixture">${t.synthetic}</div>` : null}
          </section>
          <nav aria-label=${t.title}>
            <button aria-pressed=${this.page === "devices"} @click=${() => this.setPage("devices")}>${t.devices}</button>
            <button aria-pressed=${this.page === "blueprints"} @click=${() => this.setPage("blueprints")}>${t.blueprints}</button>
            ${this.quirk ? html`
              <button aria-pressed=${this.page === "quirks"} @click=${() => this.setPage("quirks")}>${t.quirks}</button>
            ` : null}
            ${this.devicePanel ? html`
              <button aria-pressed=${this.page === "panel"} @click=${() => this.setPage("panel")}>${t.panel}</button>
            ` : null}
          </nav>
          ${this.page === "quirks" ? this.renderQuirk() : this.page === "panel" ? html`
            <section aria-label=${t.panel}>
              ${this.embeddedPanel ?? html`<p role="status">${this.panelError ? t.panelError : t.panelLoading}</p>`}
            </section>
          ` : html`
          <div class="search">
            <label for="query">${this.page === "devices" ? t.deviceSearch : t.blueprintSearch}</label>
            <input id="query" type="search" .value=${this.query}
              @input=${(event: InputEvent) => { this.query = (event.target as HTMLInputElement).value; }}>
          </div>
          <div class="content">
            <section aria-label=${t[this.page]}>
              ${this.page === "devices" ? html`
                ${deviceRows.length ? html`<ul class="entries">${deviceRows.map((item) => html`
                  <li><button class="entry" aria-pressed=${item.id === this.device?.id}
                      @click=${() => this.openDevice(item)}>
                    <span><b>${item.name}</b><span class="muted">${item.model ?? t.unknown} · ZHA</span></span>
                    <span>${t[item.state]} · ${t.blueprintCount} ${item.compatible_count}</span>
                  </button></li>`)}</ul>` : html`<p>${term ? t.noSearch : t.noDevices}</p>`}
              ` : html`
                ${ownedRows.length ? html`
                  <h3>${t.installed}</h3>
                  <ul class="entries">${ownedRows.map((item) => html`
                    <li><button class="entry" aria-pressed=${item.extension_id === this.requestedBlueprint}
                        @click=${() => this.openInstalled(item.extension_id)}>
                      <b>${this.blueprints.find((entry) => entry.id === item.extension_id)?.name ?? item.extension_id}</b>
                      <span>${item.installed_version ?? t.recover}</span>
                    </button></li>`)}</ul>` : null}
                ${blueprintRows.length ? html`<ul class="entries">${blueprintRows.map((item) => html`
                  <li><button class="entry" aria-pressed=${item.id === this.requestedBlueprint}
                      @click=${() => this.openBlueprint(item, item.id === this.requestedBlueprint ? this.blueprintDevice : undefined)}>
                    <span><b>${item.name}</b><span class="muted">${item.models.join(", ")}</span></span>
                    <span>${item.selection.version ?? t[item.selection.state]}</span>
                  </button></li>`)}</ul>` : html`<p>${term ? t.noSearch : t.noBlueprints}</p>`}
              `}
            </section>
            <aside aria-live="polite">${this.page === "devices" ? this.deviceDetail() : this.blueprintDetail()}</aside>
          </div>
          `}
        ` : null}
      </main>
    `;
  }
}

if (!customElements.get("sonoff-device-hub")) {
  customElements.define("sonoff-device-hub", DeviceHubPanel);
}
