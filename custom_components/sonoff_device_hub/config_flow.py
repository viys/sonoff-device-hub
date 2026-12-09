"""Configure the local Device Hub and extensions source overrides."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers import config_validation as cv

from .const import (
    CONF_CATALOG_FILE,
    CONF_EXTENSIONS_REF,
    CONF_EXTENSIONS_REPOSITORY,
    DEFAULT_EXTENSIONS_REF,
    DEFAULT_EXTENSIONS_REPOSITORY,
    DOMAIN,
    NAME,
)
from .events import EventLog
from .extensions_source import SourceError, normalize_ref, normalize_repository
from .registry import Registry, read_local_catalog
from .registry_schema import CatalogError, validate_catalog_bundle


def _source_schema(defaults: dict[str, str]) -> vol.Schema:
    return vol.Schema(
        {
            vol.Required(
                CONF_EXTENSIONS_REPOSITORY,
                default=defaults.get(CONF_EXTENSIONS_REPOSITORY, DEFAULT_EXTENSIONS_REPOSITORY),
            ): cv.string,
            vol.Required(
                CONF_EXTENSIONS_REF,
                default=defaults.get(CONF_EXTENSIONS_REF, DEFAULT_EXTENSIONS_REF),
            ): cv.string,
        }
    )


class DeviceHubConfigFlow(ConfigFlow, domain=DOMAIN):
    """Create the single local entry."""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Create the singleton entry with optional source defaults."""
        if self._async_current_entries():
            return self.async_abort(reason="already_configured")
        await self.async_set_unique_id(DOMAIN)
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                options = {
                    CONF_EXTENSIONS_REPOSITORY: normalize_repository(
                        user_input[CONF_EXTENSIONS_REPOSITORY]
                    ),
                    CONF_EXTENSIONS_REF: normalize_ref(user_input[CONF_EXTENSIONS_REF]),
                }
            except SourceError as error:
                errors["base"] = str(error)
            else:
                return self.async_create_entry(title=NAME, data={}, options=options)
        return self.async_show_form(
            step_id="user",
            data_schema=_source_schema({}),
            errors=errors,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Expose repository/ref overrides for branch and fork testing."""
        return DeviceHubOptionsFlow(config_entry)


class DeviceHubOptionsFlow(OptionsFlow):
    """Select Pages or a prevalidated local catalog."""

    def __init__(self, entry: ConfigEntry) -> None:
        self._entry = entry

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Validate the target before saving options and reloading the entry."""
        errors: dict[str, str] = {}
        current = self._entry.options.get(CONF_CATALOG_FILE, "")
        selected = "local" if current else "official"
        if user_input is not None:
            selected = user_input["catalog_source"]
            current = user_input.get(CONF_CATALOG_FILE, "").strip() if selected == "local" else ""
            try:
                if selected == "local":
                    def validate_file() -> None:
                        """Validate the selected file without altering the active registry."""
                        validate_catalog_bundle(read_local_catalog(self.hass, current))

                    await self.hass.async_add_executor_job(validate_file)
                else:
                    runtime = getattr(self._entry, "runtime_data", None)
                    active = runtime.registry if runtime else None
                    if active is None or active.catalog_file != "" or active.catalog is None:
                        target = Registry(
                            self.hass, Path(self.hass.config.path(".storage", f"{DOMAIN}.catalog")),
                            EventLog(), catalog_file="",
                        )
                        await target.async_load()
                        if target.catalog is None:
                            status = await target.async_refresh()
                            if target.catalog is None:
                                raise CatalogError(status["safe_error"] or "catalog_unavailable")
            except CatalogError as error:
                errors["base"] = str(error)
            except (OSError, RuntimeError):
                errors["base"] = "artifact_unavailable"
            else:
                return self.async_create_entry(
                    title="", data={**self._entry.options, CONF_CATALOG_FILE: current},
                )
        return self.async_show_form(
            step_id="init",
            data_schema=vol.Schema({
                vol.Required("catalog_source", default=selected): vol.In(["official", "local"]),
                vol.Optional(CONF_CATALOG_FILE, default=current): cv.string,
            }),
            errors=errors,
        )
