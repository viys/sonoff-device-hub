import { LitElement, css, html, type PropertyValues } from "lit";

interface Status {
  api_version: 1;
  app_version: string;
  readiness: "ready";
  capabilities: ["status"];
}

interface Connection {
  connected: boolean;
  addEventListener(event: "ready" | "disconnected", listener: () => void): void;
  removeEventListener(event: "ready" | "disconnected", listener: () => void): void;
}

interface HomeAssistant {
  connection: Connection;
  callWS<T>(message: { type: string }): Promise<T>;
}

type PanelState =
  | { kind: "loading" | "reconnecting" | "error" }
  | { kind: "ready"; status: Status };

class DeviceHubPanel extends LitElement {
  static properties = {
    hass: { attribute: false },
    state: { state: true },
  };

  static styles = css`
    :host {
      display: block;
      color: var(--primary-text-color);
      background: var(--primary-background-color);
      min-height: 100%;
    }

    main {
      max-width: 40rem;
      margin: auto;
      padding: clamp(1rem, 5vw, 2.5rem);
    }

    h1 {
      font-size: 1.6rem;
      font-weight: 500;
    }

    dl {
      padding: 0 1rem;
      border: 1px solid var(--divider-color, #888);
      border-radius: var(--ha-card-border-radius, 12px);
      background: var(--card-background-color);
    }

    dl div {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0.5rem 1.5rem;
      padding: 0.9rem 0;
    }

    dl div + div {
      border-top: 1px solid var(--divider-color, #888);
    }

    dt { color: var(--secondary-text-color); }
    dd { margin: 0; font-weight: 500; }

    button {
      font: inherit;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color, #888);
      border-radius: 6px;
      padding: 0.5rem 0.8rem;
      cursor: pointer;
    }

    button:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 3px;
    }
  `;

  declare hass?: HomeAssistant;
  declare private state: PanelState;
  private connection?: Connection;
  private request = 0;

  /** Set the initial state through Lit's reactive property. */
  constructor() {
    super();
    this.state = { kind: "loading" };
  }

  /** Restore listeners if HA reconnects the same element. */
  connectedCallback() {
    super.connectedCallback();
    this.syncConnection();
  }

  /** Detach HA listeners and invalidate in-flight requests. */
  disconnectedCallback() {
    super.disconnectedCallback();
    this.syncConnection();
  }

  /** Rebind only if HA provides a different connection. */
  protected updated(changes: PropertyValues<this>) {
    if (changes.has("hass")) this.syncConnection();
  }

  /** Track the connection for this element's current attachment. */
  private syncConnection() {
    const connection = this.isConnected ? this.hass?.connection : undefined;
    if (connection === this.connection) return;

    this.request += 1;
    this.connection?.removeEventListener("ready", this.refresh);
    this.connection?.removeEventListener("disconnected", this.onDisconnect);
    this.connection = connection;
    connection?.addEventListener("ready", this.refresh);
    connection?.addEventListener("disconnected", this.onDisconnect);
    if (connection) void this.refresh();
  }

  /** Hide stale status while the HA connection is down. */
  private onDisconnect = () => {
    this.request += 1;
    this.state = { kind: "reconnecting" };
  };

  /** Read the status through the host's authenticated WebSocket. */
  private refresh = async () => {
    if (!this.hass || !this.connection?.connected) {
      this.onDisconnect();
      return;
    }

    // Ignore older replies after a disconnect, replacement or newer request.
    const request = ++this.request;
    this.state = { kind: "loading" };
    try {
      const status = await this.hass.callWS<Status>({ type: "sonoff_device_hub/get_status" });
      if (request === this.request) this.state = { kind: "ready", status };
    } catch {
      if (request === this.request) this.state = { kind: "error" };
    }
  };

  /** Present the read-only status and recovery actions. */
  render() {
    return html`
      <main>
        <h1>SONOFF Device Hub</h1>
        <div role="status" aria-live="polite">
          ${this.state.kind === "ready"
            ? html`
                <dl>
                  <div><dt>Application version</dt><dd>${this.state.status.app_version}</dd></div>
                  <div><dt>Readiness</dt><dd>${this.state.status.readiness}</dd></div>
                </dl>
              `
            : html`<p>${{
                loading: "Loading status…",
                reconnecting: "Reconnecting to Home Assistant…",
                error: "Unable to load Device Hub status.",
              }[this.state.kind]}</p>`}
        </div>
        ${this.state.kind === "error"
          ? html`<button @click=${this.refresh}>Retry</button>`
          : null}
      </main>
    `;
  }
}

// HA may load a new cache-key URL while an older element is still registered.
if (!customElements.get("sonoff-device-hub")) {
  customElements.define("sonoff-device-hub", DeviceHubPanel);
}
