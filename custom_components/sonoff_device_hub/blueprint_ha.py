"""Bridge the C2 automation target to the pinned Home Assistant APIs."""

from pathlib import Path
from posixpath import normpath

from homeassistant.components.automation import automations_with_blueprint
from homeassistant.components.automation.config import async_validate_config_item
from homeassistant.components.automation.helpers import async_get_blueprints
from homeassistant.components.blueprint import Blueprint, BlueprintInputs
from homeassistant.components.blueprint.errors import BlueprintException
from homeassistant.config import async_hass_config_yaml, config_per_platform
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
import probatio


class BlueprintHAError(ValueError):
    """A fixed code for native validation, reference or visibility errors."""


class BlueprintHA:
    """Use native schema/cache/reload and include disabled YAML references."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Keep a reference to the local HA instance only."""
        self.hass = hass

    async def async_references(self, path: str) -> list[dict]:
        """Read merged HA configuration to find loaded and unloaded references."""
        try:
            config = await async_hass_config_yaml(self.hass)
        except (OSError, HomeAssistantError):
            raise BlueprintHAError("references_unavailable") from None
        references = []
        root = self.hass.config.path("blueprints", "automation")
        expected = normpath(str(Path(root) / path))
        for _, item in config_per_platform(config, "automation"):
            if not isinstance(item, dict) or "use_blueprint" not in item:
                continue
            reference = item["use_blueprint"]
            if not isinstance(reference, dict) or not isinstance(reference.get("path"), str):
                raise BlueprintHAError("references_unavailable")
            if normpath(str(Path(root) / reference["path"])) == expected:
                references.append(item)
        return references

    async def async_validate_references(self, path: str, blueprint: Blueprint) -> int:
        """Substitute the candidate into every existing reference before applying."""
        references = await self.async_references(path)
        try:
            for item in references:
                inputs = BlueprintInputs(blueprint, item)
                inputs.validate()
                if await async_validate_config_item(self.hass, "automation", inputs.async_substitute()) is None:
                    raise BlueprintHAError("incompatible_inputs")
        except (KeyError, TypeError, HomeAssistantError, probatio.Invalid):
            raise BlueprintHAError("incompatible_inputs") from None
        return len(references)

    def active_references(self, path: str) -> frozenset[str]:
        """Retain active entity IDs locally for post-reload identity validation."""
        return frozenset(automations_with_blueprint(self.hass, path))

    async def async_verify(self, path: str, *, present: bool, active: frozenset[str]) -> None:
        """Reset HA's blueprint cache, verify visibility and reload existing users."""
        blueprints = async_get_blueprints(self.hass)
        await blueprints.async_reset_cache()
        try:
            if present:
                await blueprints.async_get_blueprint(path)
            if active:
                await self.hass.services.async_call("automation", "reload", blocking=True)
                if self.active_references(path) != active:
                    raise BlueprintHAError("verification_failed")
        except (BlueprintException, HomeAssistantError):
            raise BlueprintHAError("verification_failed") from None
