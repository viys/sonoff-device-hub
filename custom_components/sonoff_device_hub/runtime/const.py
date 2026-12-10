"""Constants for SONOFF Device Hub."""

DOMAIN = "sonoff_device_hub"
NAME = "SONOFF Device Hub"

CONF_EXTENSIONS_REPOSITORY = "extensions_repository"
CONF_EXTENSIONS_REF = "extensions_ref"
CONF_CATALOG_FILE = "catalog_file"
CONF_CATALOG_MODE = "catalog_mode"
CONF_CATALOG_URL = "catalog_url"
CONF_CATALOG_INSTALL = "catalog_install"
CONF_CATALOG_LOCAL_DIGEST = "catalog_local_digest"

# ---------------------------------------------------------------------------
# Curated extensions hosting (single place to retarget Hub downloads/imports)
# ---------------------------------------------------------------------------
# Change DEFAULT_EXTENSIONS_REPOSITORY when the extensions repo moves.
# That one value drives:
#   - catalog / quirk / blueprint raw.githubusercontent.com URLs
#   - GitHub blob URLs stored as HA blueprint source_url (Settings → Re-import)
#   - native HA folder blueprints/automation/<owner>/… where <owner> is the
#     GitHub owner segment (today "viys"; becomes "new-owner" if you switch to
#     new-owner/some-repo). Do NOT hardcode "viys" elsewhere — use
#     ExtensionsSource.blueprint_owner / DEFAULT_EXTENSIONS_OWNER /
#     DEFAULT_EXTENSIONS_REPO_NAME / ExtensionsSource.repository_name.
# DEFAULT_EXTENSIONS_REF is the branch/tag used in those same URLs (e.g. master).
# Config-entry options can override both at runtime; defaults below are the
# production fallback used when options are unset.
DEFAULT_EXTENSIONS_REPOSITORY = "viys/sonoff-device-hub-extensions"
DEFAULT_EXTENSIONS_REF = "master"
DEFAULT_EXTENSIONS_OWNER = DEFAULT_EXTENSIONS_REPOSITORY.split("/", 1)[0]
DEFAULT_EXTENSIONS_REPO_NAME = DEFAULT_EXTENSIONS_REPOSITORY.split("/", 1)[1]
PAGES_BASE_URL = f"https://{DEFAULT_EXTENSIONS_OWNER}.github.io/{DEFAULT_EXTENSIONS_REPO_NAME}"
PUBLISHED_CATALOG_URL = f"{PAGES_BASE_URL}/catalog.json"
