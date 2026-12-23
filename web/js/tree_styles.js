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
    max-height: 440px;
    overflow-y: auto;
}
.ts-toolbar {
    display: flex;
    gap: 6px;
    align-items: center;
}
.ts-btn-small {
    background: #2e2e3a;
    color: #d8d8e6;
    border: 1px solid #48485a;
    border-radius: 4px;
    padding: 3px 8px;
    font-size: 11px;
    cursor: pointer;
}
.ts-btn-small:hover {
    background: #3d3d4f;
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
}
.ts-preview b {
    color: #79a7f2;
}
.ts-preview .neg {
    color: #e07b7b;
}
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
            const selectedSet = new Set();

            const container = document.createElement("div");
            container.className = "ts-root";

            const toolbar = document.createElement("div");
            toolbar.className = "ts-toolbar";

            const refreshBtn = document.createElement("button");
            refreshBtn.className = "ts-btn-small";
            refreshBtn.textContent = "↻ Refresh JSON";

            const clearBtn = document.createElement("button");
            clearBtn.className = "ts-btn-small";
            clearBtn.textContent = "✕ Clear Selection";

            toolbar.appendChild(refreshBtn);
            toolbar.appendChild(clearBtn);

            const treeHost = document.createElement("div");
            const preview = document.createElement("div");
            preview.className = "ts-preview";

            container.appendChild(toolbar);
            container.appendChild(treeHost);
            container.appendChild(preview);

            const domWidget = this.addDOMWidget("tree_ui", "custom", container, {
                serialize: false,
                hideOnZoom: false,
            });
            domWidget.computeSize = () => [360, 290];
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

            const updatePreview = () => {
                const pos = [];
                const neg = [];
                for (const k of selectedSet) {
                    const path = JSON.parse(k);
                    let cur = treeData;
                    for (let i = 0; i < path.length; i++) {
                        const seg = path[i];
                        if (!cur || !cur[seg]) break;
                        if (i === path.length - 1) {
                            pos.push(...splitTags(cur[seg].positive));
                            neg.push(...splitTags(cur[seg].negative));
                        }
                        cur = cur[seg].children || {};
                    }
                }
                const uniquePos = [...new Set(pos)].join(", ");
                const uniqueNeg = [...new Set(neg)].join(", ");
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

            const loadData = async (forceRefreshFiles = false) => {
                const request = ++loadRequest;
                treeHost.textContent = "Loading styles…";
                try {
                    if (forceRefreshFiles && fileWidget) {
                        const fRes = await api.fetchApi("/tree_styles/files");
                        if (request !== loadRequest) return;
                        if (!fRes.ok) throw new Error(`HTTP ${fRes.status}`);
                        const { files } = await fRes.json();
                        if (request !== loadRequest) return;
                        if (Array.isArray(files) && files.length) {
                            fileWidget.options.values = files;
                            if (!files.includes(fileWidget.value)) {
                                fileWidget.value = files[0];
                                selectedSet.clear();
                                syncHidden();
                            }
                        }
                    }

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

            refreshBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                loadData(true);
            });

            clearBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                selectedSet.clear();
                syncHidden();
                renderTree();
            });

            if (fileWidget) {
                const origCb = fileWidget.callback;
                fileWidget.callback = (val) => {
                    origCb?.call(this, val);
                    selectedSet.clear();
                    syncHidden();
                    loadData(false);
                };
            }

            const origConfigure = this.onConfigure;
            this.onConfigure = function (info) {
                origConfigure?.apply(this, arguments);
                loadSelectedFromHidden();
                loadData(false);
            };

            this.setSize([380, 380]);
            loadSelectedFromHidden();
            loadData(false);

            return r;
        };
    },
});
