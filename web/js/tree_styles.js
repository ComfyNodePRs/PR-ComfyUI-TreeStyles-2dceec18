import { app } from "../../../scripts/app.js";
import { api } from "../../../scripts/api.js";

const STYLE_CSS = `
.ts-root {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-family: sans-serif;
    font-size: 12px;
    color: #e6e6e6;
    background: #1e1e24;
    border: 1px solid #353542;
    border-radius: 6px;
    padding: 8px;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    max-width: none;
    overflow: hidden;
}
.ts-tree-host {
    flex: 1 1 auto;
    min-height: 0;
    min-width: 0;
    overflow: auto;
}
.ts-branch {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 4px;
}
.ts-children {
    margin-left: 10px;
    padding-left: 8px;
    border-left: 2px solid #4e6b9e;
    margin-top: 4px;
}
.ts-pill {
    background: #2a2a35;
    color: #d0d0de;
    border: 1px solid #424254;
    border-radius: 12px;
    padding: 4px 10px;
    font-size: 11px;
    cursor: pointer;
    user-select: none;
    transition: all 0.12s ease;
}
.ts-pill:hover {
    border-color: #6b8fd6;
    color: #ffffff;
}
.ts-pill.active {
    background: #3d6cb9;
    border-color: #79a7f2;
    color: #ffffff;
    font-weight: 600;
}
.ts-preview {
    margin-top: 6px;
    padding-top: 6px;
    border-top: 1px solid #353542;
    font-size: 10px;
    color: #a8b3cf;
    line-height: 1.35;
    word-break: break-word;
    flex: 0 1 auto;
    max-height: 45%;
    overflow: auto;
}
.ts-preview b {
    color: #79a7f2;
}
.ts-preview .neg {
    color: #e07b7b;
}
.ts-prefix-note { color: #9ba3b9; margin-top: 4px; }
`;

function injectStyles() {
    if (document.getElementById("tree-styles-css")) return;
    const style = document.createElement("style");
    style.id = "tree-styles-css";
    style.textContent = STYLE_CSS;
    document.head.appendChild(style);
}

function pathKey(path) {
    return JSON.stringify(path);
}

function splitTags(str) {
    return (str || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
}

app.registerExtension({
    name: "TreeStyles.ClickableTree",

    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (nodeData.name !== "TreeStyles") return;

        const onNodeCreated = nodeType.prototype.onNodeCreated;
        nodeType.prototype.onNodeCreated = function () {
            const r = onNodeCreated?.apply(this, arguments);
            injectStyles();

            const fileWidget = this.widgets?.find((w) => w.name === "style_file");
            const hiddenWidget = this.widgets?.find((w) => w.name === "selected_paths");

            if (hiddenWidget) {
                hiddenWidget.hidden = true;
                hiddenWidget.options = hiddenWidget.options || {};
                hiddenWidget.options.hidden = true;
                hiddenWidget.computeSize = () => [0, -4];
            }

            let treeData = {};
            let loadRequest = 0;
            let prefixes = { "+Prompt": null, "-Prompt": null };
            const selectedSet = new Set();

            const container = document.createElement("div");
            container.className = "ts-root";

            const treeHost = document.createElement("div");
            treeHost.className = "ts-tree-host";
            const preview = document.createElement("div");
            preview.className = "ts-preview";

            container.appendChild(treeHost);
            container.appendChild(preview);

            const containerNode = this;
            const domWidget = this.addDOMWidget("tree_ui", "custom", container, {
                serialize: false,
                hideOnZoom: false,
                hideInPanel: true,
                getMinHeight: () => 160,
                getHeight: () => "100%",
                afterResize() { this.width = this.node?.size?.[0] ?? containerNode.size[0]; },
                onDraw(widget) {
                    const width = containerNode.size?.[0];
                    if (Number.isFinite(width) && widget.width !== width) widget.width = width;
                },
            });
            domWidget.width = this.size?.[0];
            domWidget.serialize = false;
            domWidget.options.serialize = false;

            const syncHidden = () => {
                if (!hiddenWidget) return;
                const paths = Array.from(selectedSet).map((k) => JSON.parse(k));
                hiddenWidget.value = JSON.stringify(paths);
            };

            const loadSelectedFromHidden = () => {
                selectedSet.clear();
                if (!hiddenWidget?.value) return;
                try {
                    const arr = JSON.parse(hiddenWidget.value);
                    if (Array.isArray(arr)) {
                        for (const p of arr) {
                            if (Array.isArray(p)) selectedSet.add(pathKey(p));
                        }
                    }
                } catch {
                }
            };

            const removeDescendants = (prefixPath) => {
                const prefixStr = JSON.stringify(prefixPath).slice(0, -1);
                for (const k of Array.from(selectedSet)) {
                    if (k === pathKey(prefixPath) || k.startsWith(prefixStr + ",")) {
                        selectedSet.delete(k);
                    }
                }
            };

            const connected = name => this.inputs?.some(input => input.name === name && input.link != null);

            const updatePreview = () => {
                const pos = [];
                const neg = [];
                for (const k of selectedSet) {
                    const path = JSON.parse(k);
                    let cur = treeData;
                    for (let i = 0; i < path.length; i++) {
                        const seg = path[i];
                        if (!cur || !Object.prototype.hasOwnProperty.call(cur, seg)) break;
                        const entry = cur[seg];
                        if (!entry || typeof entry !== "object") break;
                        pos.push(...splitTags(String(entry.positive ?? "")));
                        neg.push(...splitTags(String(entry.negative ?? "")));
                        cur = entry.children || {};
                    }
                }
                const combined = (name, tags) => [
                    connected(name) ? prefixes[name] : "",
                    [...new Set(tags)].join(", "),
                ].filter(Boolean).join(", ");
                const uniquePos = combined("+Prompt", pos);
                const uniqueNeg = combined("-Prompt", neg);
                const promptLine = (label, tags, className = "") => {
                    const line = document.createElement("div");
                    const heading = document.createElement("b");
                    heading.textContent = label;
                    line.className = className;
                    line.append(heading, " " + (tags || "(none)"));
                    return line;
                };
                preview.replaceChildren(
                    promptLine("+Prompt:", uniquePos),
                    promptLine("-Prompt:", uniqueNeg, "neg"),
                );
                const links = ["+Prompt", "-Prompt"].filter(connected);
                if (links.length) {
                    const note = document.createElement("div");
                    note.className = "ts-prefix-note";
                    note.textContent = links.some(name => prefixes[name] === null)
                        ? "Connected prefixes appear after running."
                        : "Connected prefixes shown from the last run.";
                    preview.append(note);
                }
            };

            const renderBranch = (mapObj, parentPath, mountEl) => {
                if (!mapObj || typeof mapObj !== "object") return;
                const keys = Object.keys(mapObj);
                if (!keys.length) return;

                const row = document.createElement("div");
                row.className = "ts-branch";
                mountEl.appendChild(row);

                const activeChildrenMount = document.createElement("div");
                mountEl.appendChild(activeChildrenMount);

                for (const key of keys) {
                    const currentPath = [...parentPath, key];
                    const pKey = pathKey(currentPath);
                    const isActive = selectedSet.has(pKey);

                    const pill = document.createElement("div");
                    pill.className = isActive ? "ts-pill active" : "ts-pill";
                    pill.textContent = key;

                    pill.addEventListener("click", (e) => {
                        e.stopPropagation();
                        if (selectedSet.has(pKey)) {
                            removeDescendants(currentPath);
                        } else {
                            selectedSet.add(pKey);
                        }
                        syncHidden();
                        renderTree();
                    });

                    row.appendChild(pill);

                    if (isActive) {
                        const children = mapObj[key]?.children;
                        if (children && Object.keys(children).length > 0) {
                            const childBox = document.createElement("div");
                            childBox.className = "ts-children";
                            activeChildrenMount.appendChild(childBox);
                            renderBranch(children, currentPath, childBox);
                        }
                    }
                }
            };

            const renderTree = () => {
                treeHost.innerHTML = "";
                renderBranch(treeData, [], treeHost);
                updatePreview();
                this.setDirtyCanvas(true, true);
            };

            const loadData = async () => {
                const request = ++loadRequest;
                treeHost.textContent = "Loading styles…";
                try {
                    const filename = fileWidget?.value || "example.json";
                    const res = await api.fetchApi(
                        `/tree_styles/data?file=${encodeURIComponent(filename)}`
                    );
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    const data = await res.json();
                    if (request !== loadRequest) return;
                    if (!data || typeof data !== "object" || Array.isArray(data)) {
                        throw new Error("Expected a JSON object");
                    }
                    treeData = data;
                    renderTree();
                    if (!Object.keys(treeData).length) {
                        treeHost.textContent = "No styles found in this JSON file.";
                    }
                } catch (error) {
                    if (request !== loadRequest) return;
                    treeData = {};
                    renderTree();
                    treeHost.textContent = `Could not load styles: ${error.message}`;
                    console.error("[Tree Styles]", error);
                }
            };

            if (fileWidget) {
                const origCb = fileWidget.callback;
                fileWidget.callback = (val) => {
                    origCb?.call(this, val);
                    selectedSet.clear();
                    syncHidden();
                    loadData();
                };
            }

            const origConnectionsChange = this.onConnectionsChange;
            this.onConnectionsChange = function (type, slot) {
                const result = origConnectionsChange?.apply(this, arguments);
                const name = this.inputs?.[slot]?.name;
                if (type === 1 && Object.prototype.hasOwnProperty.call(prefixes, name)) {
                    prefixes[name] = null;
                    updatePreview();
                }
                return result;
            };

            const origExecuted = this.onExecuted;
            this.onExecuted = function (message) {
                const result = origExecuted?.apply(this, arguments);
                if (typeof message?.positive_prefix?.[0] === "string") {
                    prefixes["+Prompt"] = message.positive_prefix[0];
                }
                if (typeof message?.negative_prefix?.[0] === "string") {
                    prefixes["-Prompt"] = message.negative_prefix[0];
                }
                updatePreview();
                this.setDirtyCanvas?.(true, true);
                return result;
            };

            const origConfigure = this.onConfigure;
            this.onConfigure = function (info) {
                origConfigure?.apply(this, arguments);
                prefixes = { "+Prompt": null, "-Prompt": null };
                loadSelectedFromHidden();
                loadData();
            };

            this.setSize([380, 380]);
            domWidget.width = this.size[0];
            loadSelectedFromHidden();
            loadData();

            return r;
        };
    },
});
