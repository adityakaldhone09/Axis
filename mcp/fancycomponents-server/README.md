# Fancy Components MCP Server

Local stdio MCP server for [fancycomponents.dev](https://fancycomponents.dev) powered by its official `llms.txt` index and per-component `.md` docs. Requires zero extra npm dependencies (Node 18+).

## Tools
- `list_components(category?)` — list all components (optionally filtered by category)
- `search_components(query)` — search by name, slug, category, or description
- `get_component_docs(slugOrUrl)` — fetch full Markdown docs and component source code
- `get_installation_guide()` — fetch the official installation guide

## MCP Client Configuration

Add this entry to your MCP client config (Antigravity, VS Code, or Claude Desktop):

```json
{
  "mcpServers": {
    "fancycomponents": {
      "command": "node",
      "args": ["/Users/adityak/Projects/Axis/mcp/fancycomponents-server/index.mjs"]
    }
  }
}
```
