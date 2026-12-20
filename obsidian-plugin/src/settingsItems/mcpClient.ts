// The External tools page: one block per configured MCP server plus Add.

import { Setting, type SettingGroupItem } from "obsidian";
import type ClaudeCompanionPlugin from "../main";
import { addMcpServer, editMcpServer, removeMcpServer } from "./actions";
import type { McpServerConfig } from "../types";

export interface McpClientItemsContext {
  plugin: Pick<ClaudeCompanionPlugin, "externalMcp" | "saveSettings" | "settings"> & {
    secrets?: ClaudeCompanionPlugin["secrets"];
  };
  /** Re-render the settings page. */
  update(): void;
}

/** FNV-1a over UTF-16 code units as 8 lowercase hex digits. */
function secretNameHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/** SecretStorage id (lowercase alphanumeric with dashes) for an external MCP server's bearer token. */
export function externalMcpSecretId(server: Pick<McpServerConfig, "name">): string {
  const raw = server.name.trim();
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32)
    .replace(/-+$/, "") || "server";
  return `claude-companion-ext-mcp-${slug}-${secretNameHash(raw || "server")}`;
}

export function mcpClientItems(ctx: McpClientItemsContext): SettingGroupItem[] {
  const { plugin } = ctx;
  const s = plugin.settings;
  const items: SettingGroupItem[] = [];
  s.mcpClientServers.forEach((server, index) => {
    items.push({
      name: server.name.trim() || `Server ${index + 1}`,
      desc: `${server.transport === "http" ? "HTTP" : "stdio (desktop)"}${server.enabled ? "" : " · disabled"}`,
      aliases: ["mcp", "external tools"],
      render: (setting) => {
        const box = setting.settingEl.createDiv({ cls: "cc-mcp-server" });
        setting
          .addToggle((t) =>
            t.setValue(server.enabled).onChange(async (v) => {
              editMcpServer(server, { field: "enabled", value: v });
              await plugin.saveSettings();
              ctx.update();
            }),
          )
          .addButton((b) =>
            b.setButtonText("Remove").onClick(async () => {
              const store = plugin.secrets?.();
              if (server.authSecretId && store?.available()) {
                store.set(server.authSecretId, "");
              }
              removeMcpServer(s, index);
              await plugin.saveSettings();
              ctx.update();
            }),
          );

        new Setting(box).setName("Name").addText((text) =>
          text.setValue(server.name).onChange(async (v) => {
            editMcpServer(server, { field: "name", value: v });
            await plugin.saveSettings();
          }),
        );

        new Setting(box).setName("Transport").addDropdown((dd) => {
          dd.addOption("http", "HTTP (streamable)");
          dd.addOption("stdio", "stdio command (desktop)");
          dd.setValue(server.transport).onChange(async (v) => {
            editMcpServer(server, { field: "transport", value: v as McpServerConfig["transport"] });
            await plugin.saveSettings();
            ctx.update();
          });
        });

        if (server.transport === "http") {
          new Setting(box).setName("Server URL").addText((text) => {
            text.inputEl.addClass("cc-input-width-320");
            text.setPlaceholder("https://example.test/mcp").setValue(server.url).onChange(async (v) => {
              editMcpServer(server, { field: "url", value: v });
              await plugin.saveSettings();
            });
          });
          const store = plugin.secrets?.();
          if (store?.available()) {
            const hasSaved = Boolean(server.authSecretId && store.get(server.authSecretId));
            new Setting(box)
              .setName("Bearer token")
              .setDesc(
                hasSaved
                  ? "Saved in OS keychain. Enter a new value to replace, or clear to remove."
                  : "Optional bearer token sent as Authorization: Bearer. Stored in OS keychain.",
              )
              .addText((text) => {
                text.inputEl.type = "password";
                text.inputEl.addClass("cc-input-width-320");
                text
                  .setPlaceholder(hasSaved ? "Saved in OS keychain (enter to replace)" : "Stored in OS keychain (optional)")
                  .setValue("")
                  .onChange(async (v) => {
                    const trimmed = v.trim();
                    if (trimmed) {
                      const id = server.authSecretId || externalMcpSecretId(server);
                      if (store.set(id, trimmed)) {
                        server.authSecretId = id;
                      }
                    } else if (server.authSecretId) {
                      store.set(server.authSecretId, "");
                      delete server.authSecretId;
                    }
                    await plugin.saveSettings();
                  });
              });
          }
        } else {
          new Setting(box).setName("Command").addText((text) => {
            text.inputEl.addClass("cc-input-width-240");
            text.setPlaceholder("npx").setValue(server.command).onChange(async (v) => {
              editMcpServer(server, { field: "command", value: v });
              await plugin.saveSettings();
            });
          });
          new Setting(box).setName("Arguments").addText((text) => {
            text.inputEl.addClass("cc-input-width-320");
            text.setPlaceholder("-y @modelcontextprotocol/server-filesystem /path").setValue(server.args).onChange(async (v) => {
              editMcpServer(server, { field: "args", value: v });
              await plugin.saveSettings();
            });
          });
        }

        const status = box.createDiv({ cls: "cc-conn-status" });
        const error = plugin.externalMcp().errorFor(server.name.trim());
        if (error) {
          status.addClass("is-err");
          status.setText(`✗ ${error}`);
        }
        new Setting(box)
          .setName("Test connection")
          .setDesc("Connect now and count the exposed tools.")
          .addButton((button) =>
            button.setButtonText("Test").onClick(async () => {
              button.setDisabled(true);
              status.removeClass("is-ok");
              status.removeClass("is-err");
              status.setText("Connecting…");
              const result = await plugin.externalMcp().test(server);
              status.addClass(result.ok ? "is-ok" : "is-err");
              status.setText(`${result.ok ? "✓" : "✗"} ${result.message}`);
              button.setDisabled(false);
            }),
          );
      },
    });
  });
  items.push({
    name: "Add server",
    desc: "Register another MCP server for the in-chat agent.",
    render: (setting) => {
      setting.addButton((b) =>
        b.setButtonText("Add MCP server").setCta().onClick(async () => {
          addMcpServer(s);
          await plugin.saveSettings();
          ctx.update();
        }),
      );
    },
  });
  return items;
}
