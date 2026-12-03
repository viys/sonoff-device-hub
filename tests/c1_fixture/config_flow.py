"""Create one private entry for synthetic device registry ownership."""

from homeassistant.config_entries import ConfigFlow


class FixtureFlow(ConfigFlow, domain="c1_fixture"):
    """Supply a config entry that uses no physical integration."""

    async def async_step_user(self, user_input=None):
        """Create a temporary fixture entry with empty data."""
        return self.async_create_entry(title="C1 fixtures", data={})
