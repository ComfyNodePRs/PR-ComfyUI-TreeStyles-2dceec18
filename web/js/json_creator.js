import { app } from "../../../scripts/app.js";
import { api } from "../../../scripts/api.js";

const GROUPS = new Set([
    "outfit", "outfits", "clothes", "clothing", "fit", "top", "tops",
    "bottom", "bottoms", "lower", "upper", "legs", "legwear", "shoes",
    "footwear", "hair", "hairstyle", "head", "neck", "neckwear", "hands",
    "accessories", "extra", "extras", "jewels", "weapons", "props", "pose",
    "poses", "expression", "expressions", "background", "backgrounds",
]);
const GENERIC = new Set(["1girl", "1boy", "solo", "1woman", "1man", "2girls", "2boys"]);

const CSS = `
.tsc-root {
    box-sizing: border-box; display: flex; flex-direction: column; gap: 10px;
    width: 100%; max-width: none; height: 100%; min-width: 0; min-height: 0; padding: 10px; overflow: hidden;
    background: #1e1e24; color: #e5e5ee; border: 1px solid #353542;
    border-radius: 7px; font: 12px/1.4 sans-serif;
}
.tsc-root * { box-sizing: border-box; }
.tsc-root [hidden] { display: none !important; }
.tsc-header, .tsc-footer { flex: 0 0 auto; }
.tsc-header { display: flex; justify-content: space-between; gap: 8px; align-items: center; flex-wrap: wrap; }
.tsc-header-actions { display: flex; gap: 8px; align-items: center; }
.tsc-header strong { font-size: 12px; color: #e5e5ee; }
.tsc-count, .tsc-hint { color: #9ba3b9; font-size: 11px; }
.tsc-scroll {
    flex: 1 1 auto; min-height: 65px; overflow: auto; overscroll-behavior: contain;
    padding: 2px 3px 8px 0; scrollbar-width: thin; scrollbar-color: #54546a transparent;
}
.tsc-level { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.tsc-children {
    margin: 4px 0 1px 8px; padding-left: 10px; border-left: 1px solid #536b92;
    min-width: 0;
}
.tsc-item { min-width: 0; }
.tsc-line { display: flex; gap: 5px; align-items: flex-start; min-width: 180px; }
.tsc-root input, .tsc-root textarea {
    display: block; min-width: 0; width: 100%; padding: 6px 8px;
    color: #e5e5ee; background: #272733; border: 1px solid #444456;
    border-radius: 5px; outline: none; font: inherit;
}
.tsc-root input:focus, .tsc-root textarea:focus {
    border-color: #79a7f2; box-shadow: 0 0 0 1px #79a7f233;
}
.tsc-root input::placeholder, .tsc-root textarea::placeholder { color: #8790a7; }
.tsc-text { flex: 1; min-width: 0; min-height: 31px; }
.tsc-order { display: flex; gap: 3px; align-items: center; flex: 0 0 auto; align-self: stretch; }
.tsc-button {
    background: #2c2c38; border: 1px solid #48485a; color: #d7d9e4;
    border-radius: 4px; font: inherit; cursor: pointer; padding: 4px 8px;
}
.tsc-order .tsc-button { width: 23px; padding: 0; font-size: 12px; }
.tsc-button:hover:not(:disabled) { background: #3d3d4f; border-color: #79a7f2; }
.tsc-button:disabled { opacity: .35; cursor: default; }
.tsc-load-panel { display: flex; flex-direction: column; gap: 7px; }
.tsc-load-files { display: flex; flex-direction: column; gap: 4px; }
.tsc-load-files .tsc-button { text-align: left; overflow-wrap: anywhere; }
.tsc-browse { align-self: flex-start; }
.tsc-item.tsc-empty > .tsc-line > .tsc-text { border-style: dashed; background: #21212a; }
.tsc-tags { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; gap: 5px; margin: 4px 0; min-width: 180px; }
.tsc-tags textarea { min-height: 29px; max-height: none; resize: none; overflow: hidden; overflow-wrap: anywhere; white-space: pre-wrap; }
.tsc-positive { border-left: 2px solid #78aa90 !important; }
.tsc-negative { border-left: 2px solid #c47e7e !important; }
.tsc-footer { display: flex; flex-direction: column; gap: 5px; border-top: 1px solid #353542; padding-top: 8px; }
.tsc-file-row { display: flex; align-items: center; gap: 7px; }
.tsc-file-row label { flex: 0 0 auto; font-weight: 600; }
.tsc-file-row input { flex: 1 1 0; }
.tsc-status { font-size: 11px; color: #9ba3b9; min-height: 15px; overflow-wrap: anywhere; }
.tsc-status.tsc-success { color: #8ed6a5; }
.tsc-status.tsc-error { color: #ff9b9b; }
`;

function injectCSS() {
    if (document.getElementById("tree-styles-creator-css")) return;
    const style = document.createElement("style");
    style.id = "tree-styles-creator-css";
    style.textContent = CSS;
    document.head.appendChild(style);
}

function make(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
}

function fitTagField(field) {
    if (!field.clientWidth) return;
    field.style.height = "auto";
    const border = field.offsetHeight - field.clientHeight;
    field.style.height = `${Math.ceil(field.scrollHeight + border)}px`;
}

function blank() {
    return {name: "", positive: "", negative: "", children: []};
}

function hasContent(row) {
    return !!(row.name.trim() || row.positive.trim() || row.negative.trim() ||
        row.children.some(hasContent));
}

function cleanRows(rows) {
    return rows.filter(hasContent).map(row => ({
        name: row.name, positive: row.positive, negative: row.negative,
        children: cleanRows(row.children),
    }));
}

function restoreRows(value, depth = 0) {
    if (!Array.isArray(value) || depth > 64) return [];
    return value.filter(row => row && typeof row === "object").map(row => {
        const children = restoreRows(row.children, depth + 1);
        const negative = typeof row.negative === "string" ? row.negative : "";
        if (typeof row.name === "string") {
            return {name: row.name, positive: typeof row.positive === "string" ? row.positive : "", negative, children};
        }
        const text = typeof row.text === "string" ? row.text.trim() : "";
        const label = typeof row.label === "string" ? row.label.trim() : "";
        const mode = ["auto", "tags", "group"].includes(row.mode) ? row.mode : "auto";
        const group = mode === "group" || (mode === "auto" &&
            (text.endsWith(":") || GROUPS.has(text.toLowerCase())));
        let derived;
        if (group) {
            derived = text.replace(/:+$/, "").trim();
        } else {
            const tags = text.split(",").map(t => t.trim()).filter(Boolean);
            derived = tags.find(t => !GENERIC.has(t.toLowerCase())) || tags[0] || text;
            derived = derived.replace(/\s*\\?\(.*$/, "").trim() || derived;
        }
        return {
            name: label || derived.charAt(0).toUpperCase() + derived.slice(1),
            positive: group ? "" : text,
            negative, children,
        };
    });
}


function rowsFromTree(tree, depth = 0) {
    if (!tree || typeof tree !== "object" || Array.isArray(tree)) {
        throw new Error("Expected a Tree Styles JSON object.");
    }
    if (depth > 64) throw new Error("Maximum tree depth is 64 levels.");
    return Object.entries(tree).map(([name, entry]) => {
        if (!name.trim() || !entry || typeof entry !== "object" || Array.isArray(entry)) {
            throw new Error("Invalid category in JSON.");
        }
        const positive = entry.positive ?? "";
        const negative = entry.negative ?? "";
        if (typeof positive !== "string" || typeof negative !== "string") {
            throw new Error(`Invalid tags for "${name}".`);
        }
        return {name, positive, negative, children: rowsFromTree(entry.children ?? {}, depth + 1)};
    });
}

function checkRows(rows, parent = []) {
    const names = new Set();
    let count = 0;
    for (const row of rows) {
        const name = row.name.trim();
        if (!name) return { count, error: "An entry has no name. Type a name or click away to remove it." };
        if (names.has(name)) {
            return { count, error: `Duplicate name "${name}" in ${parent.join(" / ") || "root"}.` };
        }
        names.add(name);
        count++;
        const child = checkRows(row.children, [...parent, name]);
        count += child.count;
        if (child.error) return { count, error: child.error };
    }
    return { count, error: "" };
}

function hideWidget(widget) {
    widget.hidden = true;
    widget.options = widget.options || {};
    widget.options.hidden = true;
    widget.computeSize = () => [0, -4];
}

app.registerExtension({
    name: "TreeStyles.Creator",
    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (nodeData.name !== "TreeStylesJSONCreator") return;

        const original = nodeType.prototype.onNodeCreated;
        nodeType.prototype.onNodeCreated = function () {
            const result = original?.apply(this, arguments);
            const node = this;
            const stateWidget = node.widgets?.find(w => w.name === "editor_state");
            const fileWidget = node.widgets?.find(w => w.name === "filename");
            if (!stateWidget || !fileWidget || !node.addDOMWidget) return result;

            injectCSS();
            hideWidget(stateWidget);
            hideWidget(fileWidget);
            let rows = [];
            let loadRequest = 0;

            const root = make("div", "tsc-root");
            const header = make("div", "tsc-header");
            const title = make("strong", "", "Style tree");
            const countLabel = make("span", "tsc-count", "0 entries");
            const headerActions = make("div", "tsc-header-actions");
            const loadButton = make("button", "tsc-button", "Load JSON");
            loadButton.type = "button";
            loadButton.setAttribute("aria-expanded", "false");
            const loadInput = make("input");
            loadInput.type = "file";
            loadInput.accept = ".json,application/json";
            loadInput.hidden = true;
            loadInput.setAttribute("aria-label", "Load style JSON");
            headerActions.append(countLabel, loadButton, loadInput);
            header.append(title, headerActions);
            const scroll = make("div", "tsc-scroll");
            const treeHost = make("div", "tsc-level");
            const loadPanel = make("div", "tsc-load-panel");
            loadPanel.hidden = true;
            const loadLabel = make("strong", "", "JSON files in the node directory");
            const loadFiles = make("div", "tsc-load-files");
            const browseButton = make("button", "tsc-button tsc-browse", "Browse local files…");
            browseButton.type = "button";
            loadPanel.append(loadLabel, loadFiles, browseButton);
            scroll.append(treeHost, loadPanel);
            const footer = make("div", "tsc-footer");
            const fileRow = make("div", "tsc-file-row");
            const fileLabel = make("label", "", "Filename");
            const fileInput = make("input");
            fileInput.type = "text";
            fileInput.placeholder = "styles.json";
            fileInput.setAttribute("aria-label", "Filename");
            fileRow.append(fileLabel, fileInput);
            const hint = make("div", "tsc-hint", "Queue to save in the node pack. Same filename replaces the file.");
            const status = make("div", "tsc-status", "No entries · nothing to save.");
            status.setAttribute("role", "status");
            footer.append(fileRow, hint, status);
            root.append(header, scroll, footer);

            let fitFrame = null;
            function scheduleTagFit() {
                if (fitFrame !== null) return;
                fitFrame = requestAnimationFrame(() => {
                    fitFrame = null;
                    treeHost.querySelectorAll("textarea").forEach(fitTagField);
                });
            }

            let previousWidth = -1;
            const resizeObserver = typeof ResizeObserver === "function"
                ? new ResizeObserver(() => {
                    const width = treeHost.clientWidth;
                    if (width !== previousWidth) {
                        previousWidth = width;
                        scheduleTagFit();
                    }
                })
                : null;
            resizeObserver?.observe(treeHost);

            root.addEventListener("keydown", e => e.stopPropagation());
            root.addEventListener("keyup", e => e.stopPropagation());
            scroll.addEventListener("wheel", e => e.stopPropagation(), { passive: true });

            const showStatus = (message, kind = "") => {
                status.className = "tsc-status" + (kind ? " tsc-" + kind : "");
                status.textContent = message;
            };

            function sync(edited = true) {
                const saved = cleanRows(rows);
                stateWidget.value = JSON.stringify(saved);
                fileWidget.value = fileInput.value;
                const { count, error } = checkRows(saved);
                countLabel.textContent = `${count} ${count === 1 ? "entry" : "entries"}`;
                if (error) showStatus(error, "error");
                else if (!count) showStatus("No entries · nothing to save.");
                else if (!fileInput.value.trim()) showStatus("Enter a filename.", "error");
                else if (edited) showStatus("Ready to save · queue workflow");
                else showStatus("Queue workflow to save.");
                node.setDirtyCanvas?.(true, true);
            }

            function renderLevel(list, mount, depth, parentRow = null) {
                const placeholder = () => parentRow
                    ? [parentRow.name.trim(), "Sub Category"].filter(Boolean).join(" ")
                    : "Category";
                if (!list.length || hasContent(list[list.length - 1])) list.push(blank());
                const controls = new Map();

                function updateOrderButtons() {
                    for (const [row, control] of controls) {
                        const index = list.indexOf(row);
                        control.order.hidden = !row.name.trim();
                        control.up.disabled = index <= 0 || !list[index - 1]?.name.trim();
                        control.down.disabled = index < 0 || !list[index + 1]?.name.trim();
                    }
                }

                function move(row, offset) {
                    const index = list.indexOf(row);
                    const target = index + offset;
                    if (index < 0 || !row.name.trim() || !list[target]?.name.trim()) return;
                    [list[index], list[target]] = [list[target], list[index]];
                    for (const entry of list) mount.append(controls.get(entry).item);
                    updateOrderButtons();
                    sync();
                }

                const appendRow = row => {
                    const item = make("div", "tsc-item");
                    const line = make("div", "tsc-line");
                    const input = make("input", "tsc-text");
                    input.type = "text";
                    input.placeholder = placeholder();
                    input.setAttribute("aria-label", depth === 0 ? "Root entry" : "Child entry");
                    input.value = row.name;
                    const order = make("div", "tsc-order");
                    const up = make("button", "tsc-button", "↑");
                    const down = make("button", "tsc-button", "↓");
                    up.type = down.type = "button";
                    up.title = "Move up";
                    down.title = "Move down";
                    up.setAttribute("aria-label", "Move category up");
                    down.setAttribute("aria-label", "Move category down");
                    up.addEventListener("click", () => move(row, -1));
                    down.addEventListener("click", () => move(row, 1));
                    order.append(up, down);
                    line.append(input, order);
                    controls.set(row, {item, input, order, up, down});

                    const tags = make("div", "tsc-tags");
                    const positive = make("textarea", "tsc-positive");
                    positive.rows = 1;
                    positive.placeholder = "+Tags (optional)";
                    positive.setAttribute("aria-label", "Positive tags");
                    positive.value = row.positive;
                    const negative = make("textarea", "tsc-negative");
                    negative.rows = 1;
                    negative.placeholder = "-Tags (optional)";
                    negative.setAttribute("aria-label", "Negative tags");
                    negative.value = row.negative;
                    tags.append(positive, negative);

                    const childHost = make("div", "tsc-children tsc-level");
                    item.append(line, tags, childHost);
                    mount.append(item);
                    let childrenMounted = false;
                    let refreshChildPlaceholders;
                    let activated = hasContent(row);

                    function updateRow() {
                        if (row.name.trim()) activated = true;
                        item.classList.toggle("tsc-empty", !activated);
                        tags.hidden = !activated;
                        childHost.hidden = (!activated || depth >= 63) && !row.children.some(hasContent);
                        if (!childHost.hidden && !childrenMounted) {
                            childrenMounted = true;
                            refreshChildPlaceholders = renderLevel(row.children, childHost, depth + 1, row);
                        }
                        refreshChildPlaceholders?.();
                        scheduleTagFit();
                    }

                    function ensureSibling() {
                        if (!list.length || hasContent(list[list.length - 1])) {
                            const next = blank();
                            list.push(next);
                            appendRow(next);
                        }
                    }

                    input.addEventListener("input", () => {
                        row.name = input.value;
                        updateRow();
                        ensureSibling();
                        updateOrderButtons();
                        sync();
                    });

                    positive.addEventListener("input", () => {
                        row.positive = positive.value;
                        fitTagField(positive);
                        sync();
                    });
                    negative.addEventListener("input", () => {
                        row.negative = negative.value;
                        fitTagField(negative);
                        sync();
                    });

                    input.addEventListener("blur", () => {
                        if (row.name.trim()) return;
                        if (!activated && list[list.length - 1] === row) return;
                        const index = list.indexOf(row);
                        if (index !== -1) list.splice(index, 1);
                        item.remove();
                        controls.delete(row);
                        ensureSibling();
                        updateOrderButtons();
                        sync();
                    });

                    updateRow();
                };
                for (const row of list) appendRow(row);
                updateOrderButtons();
                return () => {
                    for (const control of controls.values()) control.input.placeholder = placeholder();
                };
            }

            function restore() {
                setLoadPanel(false);
                loadRequest++;
                try {
                    rows = restoreRows(JSON.parse(stateWidget.value || "[]"));
                } catch {
                    rows = [];
                }
                fileInput.value = typeof fileWidget.value === "string" ? fileWidget.value : "styles.json";
                treeHost.replaceChildren();
                renderLevel(rows, treeHost, 0);
                sync(false);
            }

            function setLoadPanel(open) {
                loadPanel.hidden = !open;
                treeHost.hidden = open;
                loadButton.textContent = open ? "Close" : "Load JSON";
                loadButton.setAttribute("aria-expanded", String(open));
                if (open) scroll.scrollTop = 0;
                else scheduleTagFit();
            }

            function applyLoaded(data, filename) {
                const nextRows = rowsFromTree(data);
                const {error} = checkRows(nextRows);
                if (error) throw new Error(error);
                if (rows.some(hasContent) && !window.confirm("Replace the current style tree?")) return;
                rows = nextRows;
                fileInput.value = filename;
                treeHost.replaceChildren();
                renderLevel(rows, treeHost, 0);
                setLoadPanel(false);
                scroll.scrollTop = 0;
                sync();
                showStatus(`Loaded · ${filename}`, "success");
            }

            async function loadFromDirectory(filename) {
                const request = ++loadRequest;
                showStatus(`Loading · ${filename}`);
                try {
                    const response = await api.fetchApi(
                        `/tree_styles/data?file=${encodeURIComponent(filename)}`
                    );
                    if (!response.ok) throw new Error(`HTTP ${response.status}`);
                    const data = await response.json();
                    if (request === loadRequest) applyLoaded(data, filename);
                } catch (error) {
                    if (request === loadRequest) showStatus(`Could not load JSON: ${error.message}`, "error");
                }
            }

            loadButton.addEventListener("click", async () => {
                const request = ++loadRequest;
                if (!loadPanel.hidden) {
                    setLoadPanel(false);
                    return;
                }

                setLoadPanel(true);
                loadFiles.textContent = "Loading files…";
                try {
                    const response = await api.fetchApi("/tree_styles/files");
                    if (!response.ok) throw new Error(`HTTP ${response.status}`);
                    const {files} = await response.json();
                    if (request !== loadRequest) return;
                    if (!Array.isArray(files)) throw new Error("Invalid file list.");
                    loadFiles.replaceChildren();
                    for (const name of files) {
                        if (typeof name !== "string" || !name.toLowerCase().endsWith(".json")) continue;
                        const button = make("button", "tsc-button", name);
                        button.type = "button";
                        button.addEventListener("click", () => loadFromDirectory(name));
                        loadFiles.append(button);
                    }
                    if (!loadFiles.children.length) loadFiles.textContent = "No JSON files found.";
                } catch (error) {
                    if (request === loadRequest) loadFiles.textContent = `Could not list files: ${error.message}`;
                }
            });

            browseButton.addEventListener("click", () => {
                loadRequest++;
                loadInput.value = "";
                loadInput.click();
            });

            loadInput.addEventListener("change", async () => {
                const file = loadInput.files?.[0];
                if (!file) return;
                const request = ++loadRequest;
                try {
                    const data = JSON.parse(await file.text());
                    if (request === loadRequest) applyLoaded(data, file.name);
                } catch (error) {
                    if (request === loadRequest) showStatus(`Could not load JSON: ${error.message}`, "error");
                }
            });

            fileInput.addEventListener("input", () => sync());
            const widget = node.addDOMWidget("json_creator_ui", "custom", root, {
                serialize: false, hideOnZoom: false, hideInPanel: true,
                getMinHeight: () => 245, getHeight: () => "100%",
                afterResize() {
                    this.width = node.size[0];
                    scheduleTagFit();
                },
                onDraw(widget) {
                    const width = node.size?.[0];
                    if (Number.isFinite(width) && widget.width !== width) {
                        widget.width = width;
                        scheduleTagFit();
                    }
                },
            });
            widget.width = node.size?.[0];
            widget.serialize = false;
            widget.options.serialize = false;

            const previousRemoved = node.onRemoved;
            node.onRemoved = function () {
                resizeObserver?.disconnect();
                if (fitFrame !== null) cancelAnimationFrame(fitFrame);
                fitFrame = null;
                return previousRemoved?.apply(this, arguments);
            };

            const previousConfigure = node.onConfigure;
            node.onConfigure = function () {
                previousConfigure?.apply(this, arguments);
                if (node.title === "JSON Creator") node.title = "Tree Styles Creator";
                restore();
            };
            const previousExecuted = node.onExecuted;
            node.onExecuted = function (message) {
                previousExecuted?.apply(this, arguments);
                const saved = message?.saved_file?.[0];
                if (saved) showStatus(`Saved · ${saved}`, "success");
            };
            node.setSize([460, 435]);
            widget.width = node.size[0];
            restore();
            return result;
        };
    },
});
