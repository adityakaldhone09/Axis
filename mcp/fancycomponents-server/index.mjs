#!/usr/bin/env node
import readline from "node:readline";

const BASE_URL = "https://fancycomponents.dev";
const LLMS_TXT_URL = `${BASE_URL}/llms.txt`;
const INSTALL_URL = `${BASE_URL}/docs/installation.md`;

let cachedIndex = null;
let cachedAt = 0;
const CACHE_TTL_MS = 10 * 60 * 1000;

async function fetchIndex() {
  if (cachedIndex && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedIndex;
  }
  const res = await fetch(LLMS_TXT_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${LLMS_TXT_URL}: HTTP ${res.status}`);
  }
  const text = await res.text();
  const components = [];
  const lineRegex = /^- \[([^\]]+)\]\((https:\/\/fancycomponents\.dev\/docs\/components\/([^)]+?)\.md)\):\s*(.+)$/;

  for (const line of text.split(/\r?\n/)) {
    const m = line.trim().match(lineRegex);
    if (!m) continue;
    const [, name, url, slug, description] = m;
    const category = slug.split("/")[0] || "general";
    components.push({ name, slug, category, url, description });
  }

  cachedIndex = components;
  cachedAt = Date.now();
  return components;
}

const TOOLS = [
  {
    name: "list_components",
    description:
      "List all components from fancycomponents.dev, optionally filtered by category (background, blocks, carousel, filter, image, physics, text).",
    inputSchema: {
      type: "object",
      properties: {
        category: {
          type: "string",
          description: "Optional category slug to filter by.",
        },
      },
    },
  },
  {
    name: "search_components",
    description:
      "Search fancycomponents.dev components by keyword in name, category, slug, or description.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search term, e.g. 'number ticker', 'underline', 'text'.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_component_docs",
    description:
      "Fetch the full Markdown documentation and source code for a component by slug (e.g. 'text/basic-number-ticker') or full .md URL.",
    inputSchema: {
      type: "object",
      properties: {
        slugOrUrl: {
          type: "string",
          description: "Component slug or full fancycomponents.dev .md URL.",
        },
      },
      required: ["slugOrUrl"],
    },
  },
  {
    name: "get_installation_guide",
    description: "Fetch the fancycomponents.dev installation guide.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
];

async function handleToolCall(name, args = {}) {
  if (name === "list_components") {
    const all = await fetchIndex();
    const cat = typeof args.category === "string" ? args.category.trim().toLowerCase() : "";
    const filtered = cat ? all.filter((c) => c.category.toLowerCase() === cat) : all;
    return {
      content: [{ type: "text", text: JSON.stringify(filtered, null, 2) }],
    };
  }

  if (name === "search_components") {
    const query = String(args.query || "").trim().toLowerCase();
    const all = await fetchIndex();
    const matches = all.filter((c) =>
      `${c.name} ${c.slug} ${c.category} ${c.description}`.toLowerCase().includes(query)
    );
    return {
      content: [{ type: "text", text: JSON.stringify(matches, null, 2) }],
    };
  }

  if (name === "get_component_docs") {
    const raw = String(args.slugOrUrl || "").trim();
    if (!raw) throw new Error("slugOrUrl is required");

    let targetUrl;
    if (raw.startsWith("https://fancycomponents.dev/") && raw.endsWith(".md")) {
      targetUrl = raw;
    } else {
      const cleanSlug = raw.replace(/^\/+/, "").replace(/\.md$/, "");
      targetUrl = `${BASE_URL}/docs/components/${cleanSlug}.md`;
    }

    const res = await fetch(targetUrl);
    if (!res.ok) {
      throw new Error(`Failed to fetch ${targetUrl}: HTTP ${res.status}`);
    }
    const markdown = await res.text();
    return {
      content: [{ type: "text", text: markdown }],
    };
  }

  if (name === "get_installation_guide") {
    const res = await fetch(INSTALL_URL);
    if (!res.ok) {
      throw new Error(`Failed to fetch ${INSTALL_URL}: HTTP ${res.status}`);
    }
    const markdown = await res.text();
    return {
      content: [{ type: "text", text: markdown }],
    };
  }

  throw new Error(`Unknown tool: ${name}`);
}

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  const { id, method, params } = req;

  if (method === "notifications/initialized") {
    return;
  }

  try {
    if (method === "initialize") {
      send({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: {
            name: "fancycomponents-mcp",
            version: "1.0.0",
          },
        },
      });
      return;
    }

    if (method === "tools/list") {
      send({
        jsonrpc: "2.0",
        id,
        result: { tools: TOOLS },
      });
      return;
    }

    if (method === "tools/call") {
      const result = await handleToolCall(params?.name, params?.arguments);
      send({
        jsonrpc: "2.0",
        id,
        result,
      });
      return;
    }

    if (id !== undefined) {
      send({
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      });
    }
  } catch (err) {
    if (id !== undefined) {
      send({
        jsonrpc: "2.0",
        id,
        error: {
          code: -32000,
          message: err instanceof Error ? err.message : String(err),
        },
      });
    }
  }
});
