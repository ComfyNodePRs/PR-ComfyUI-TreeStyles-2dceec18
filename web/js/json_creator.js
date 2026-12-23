import { app } from "../../../scripts/app.js";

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
    width: 100%; height: 100%; min-height: 0; padding: 10px; overflow: hidden;
    background: #1e1e24; color: #e5e5ee; border: 1px solid #353542;
    border-radius: 7px; font: 12px/1.4 sans-serif;
}
.tsc-root * { box-sizing: border-box; }
.tsc-root [hidden] { display: none !important; }
.tsc-header, .tsc-footer { flex: 0 0 auto; }
.tsc-header { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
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
.tsc-text { flex: 1; min-width: 0; min-height: 31px; resize: vertical; }
.tsc-item.tsc-empty > .tsc-line > .tsc-text { border-style: dashed; background: #21212a; }
.tsc-tags { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin: 4px 0; min-width: 180px; }
.tsc-tags textarea { min-height: 29px; resize: vertical; }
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

            const root = make("div", "tsc-root");
            const header = make("div", "tsc-header");
            const title = make("strong", "", "Style tree");
            const countLabel = make("span", "tsc-count", "0 entries");
            header.append(title, countLabel);
            const scroll = make("div", "tsc-scroll");
            const treeHost = make("div", "tsc-level");
            scroll.append(treeHost);
            const footer = make("div", "tsc-footer");
            const fileRow = make("div", "tsc-file-row");
            const fileLabel = make("label", "", "Filename");
            const fileInput = make("input");
            fileInput.type = "text";
            fileInput.placeholder = "styles.json";
            fileInput.setAttribute("aria-label", "Filename");
            fileRow.append(fileLabel, fileInput);
            const hint = make("div", "tsc-hint", "Queue to save in Tree_Styles. Same filename replaces the file.");
            const status = make("div", "tsc-status", "No entries · nothing to save.");
            status.setAttribute("role", "status");
            footer.append(fileRow, hint, status);
            root.append(header, scroll, footer);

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

            function renderLevel(list, mount, depth) {
                if (!list.length || hasContent(list[list.length - 1])) list.push(blank());
                const appendRow = row => {
                    const item = make("div", "tsc-item");
                    const line = make("div", "tsc-line");
                    const input = make("input", "tsc-text");
                    input.type = "text";
                    input.placeholder = depth === 0 ? "Character or style name…" : "Category or option name…";
                    input.setAttribute("aria-label", depth === 0 ? "Root entry" : "Child entry");
                    input.value = row.name;
                    line.append(input);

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
                    let activated = hasContent(row);

                    function updateRow() {
                        if (row.name.trim()) activated = true;
                        item.classList.toggle("tsc-empty", !activated);
                        tags.hidden = !activated;
                        childHost.hidden = (!activated || depth >= 63) && !row.children.some(hasContent);
                        if (!childHost.hidden && !childrenMounted) {
                            childrenMounted = true;
                            renderLevel(row.children, childHost, depth + 1);
                        }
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
                        sync();
                    });

                    positive.addEventListener("input", () => {
                        row.positive = positive.value;
                        sync();
                    });
                    negative.addEventListener("input", () => {
                        row.negative = negative.value;
                        sync();
                    });

                    input.addEventListener("blur", () => {
                        if (row.name.trim()) return;
                        if (!activated && list[list.length - 1] === row) return;
                        const index = list.indexOf(row);
                        if (index !== -1) list.splice(index, 1);
                        item.remove();
                        ensureSibling();
                        sync();
                    });

                    updateRow();
                };
                for (const row of list) appendRow(row);
            }

            function restore() {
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

            fileInput.addEventListener("input", () => sync());
            const widget = node.addDOMWidget("json_creator_ui", "custom", root, {
                serialize: false, hideOnZoom: false,
                getMinHeight: () => 245, getHeight: () => "100%",
            });
            widget.serialize = false;
            widget.options.serialize = false;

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
            restore();
            return result;
        };
    },
});
