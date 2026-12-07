"""Configure the local Device Hub and extensions source overrides."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers import config_validation as cv

from .const import (
    CONF_EXTENSIONS_REF,
    CONF_EXTENSIONS_REPOSITORY,
    DEFAULT_EXTENSIONS_REF,
    DEFAULT_EXTENSIONS_REPOSITORY,
    DOMAIN,
    NAME,
)
from .extensions_source import SourceError, normalize_ref, normalize_repository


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
    """Edit the curated extensions repository and git ref."""

    def __init__(self, entry: ConfigEntry) -> None:
        self._entry = entry

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Update source options used for catalog and blueprint downloads."""
        errors: dict[str, str] = {}
        current = {
            CONF_EXTENSIONS_REPOSITORY: self._entry.options.get(
                CONF_EXTENSIONS_REPOSITORY, DEFAULT_EXTENSIONS_REPOSITORY
            ),
            CONF_EXTENSIONS_REF: self._entry.options.get(
                CONF_EXTENSIONS_REF, DEFAULT_EXTENSIONS_REF
            ),
        }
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
                return self.async_create_entry(title="", data=options)
        return self.async_show_form(
            step_id="init",
            data_schema=_source_schema(current),
            errors=errors,
        )
