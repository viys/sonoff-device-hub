"""Configure the local Device Hub."""

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN, NAME


class DeviceHubConfigFlow(ConfigFlow, domain=DOMAIN):
    """Create the single local entry."""

    async def async_step_user(self, user_input: dict | None = None) -> ConfigFlowResult:
        """Create the entry directly because the status panel needs no options."""
        # Reject entries already present, including entries that failed setup.
        if self._async_current_entries():
            return self.async_abort(reason="already_configured")
        # Reserve the singleton while HA finishes creating the entry.
        await self.async_set_unique_id(DOMAIN)
        return self.async_create_entry(title=NAME, data={})
