# ComfyUI-TreeStyles

<p align="center">
  <img src="https://raw.githubusercontent.com/SuperMegaMan97/ComfyUI-TreeStyles/main/icon.webp" alt="ComfyUI-TreeStyles icon" width="256" />
</p>
<p align="center">
  <img src="https://raw.githubusercontent.com/SuperMegaMan97/ComfyUI-TreeStyles/main/example.webp" alt="ComfyUI-TreeStyles node preview" width="720" />
</p>

**Build, organize, and reuse prompts with a clickable style tree.**

ComfyUI-TreeStyles adds two lightweight custom nodes for managing hierarchical positive and negative prompts. Create reusable character presets, outfits, expressions, poses, and other styles without manually editing JSON.

## Features

- **Interactive style tree** — select multiple branches in a vertical, expandable hierarchy.
- **Cumulative tags** — inherit parent tags and automatically remove duplicate style tags.
- **Prompt chaining** — prepend existing positive and negative prompts through optional inputs.
- **Prompt preview** — see the selected tags directly in the node.
- **Visual editor** — create, load, edit, reorder, and save style trees without writing JSON.
- **Resizable interface** — both nodes adapt to their width and height; tag fields expand to fit their contents.

## Installation

**ComfyUI Manager:** Search for TreeStyles in the custom node manager and install it.

**Manual installation:** Run the following from your ComfyUI `custom_nodes` directory:

```bash
git clone https://github.com/SuperMegaMan97/ComfyUI-TreeStyles.git
```

Restart ComfyUI and refresh your browser.

No additional Python packages are required beyond those provided by ComfyUI.

## Nodes

Both nodes are available under the **Tree Styles** category.

| Node | Inputs | Outputs |
| :--- | :--- | :--- |
| **Tree Styles** | Optional `+Prompt`, `-Prompt` | `+Prompt`, `-Prompt` (STRING) |
| **Tree Styles Creator** | None | None |

### Tree Styles

1. Select a JSON file from the dropdown.
2. Click a category to select it and reveal its subcategories. Click it again to deselect the entire branch.
3. Combine options across multiple branches to build your prompt.
4. Optionally connect existing positive or negative prompts to the matching inputs.
5. Connect the outputs to your text encoders or other prompt nodes.

Selected tags appear in the preview immediately. Connected prompt prefixes appear in the preview after the workflow runs.

Refresh your browser to discover newly saved or updated JSON files.

### Tree Styles Creator

1. Enter a category name and, optionally, its positive and negative tags.
2. Add subcategories or sibling options using the automatically generated fields.
3. Use the **↑ / ↓** buttons to reorder entries within their own branch.
4. Enter a filename and queue the workflow to save your style tree.

To edit an existing tree, click **Load JSON** and select a file from the node pack's directory, or browse for a local JSON file. The editor automatically fills in the categories, tags, and filename.

- Entries without tags act as categories.
- Subcategory placeholders display the name of their immediate parent.
- Positive and negative tag fields automatically resize to show their full contents.
- To delete an entry and its descendants, clear its name and click outside the field.

> [!NOTE]
> The Creator works independently of the rest of your workflow. JSON files are saved in the installed node pack's folder. Saving with an existing filename replaces that file. An empty editor saves nothing.

## Style structure

Organize your styles however you like. For example, a simplified branch from the included presets:

```text
Reze
├── Default
│   ├── Hair
│   │   ├── Bun
│   │   └── Loose
│   ├── Neck
│   ├── Legs
│   └── Shoes
├── Cafe
└── Casual
```

Selecting **Bun** includes the tags from **Reze**, **Default**, **Hair**, and **Bun**. Multiple selections combine their tags without repeating shared style tags.

The included `example.json` contains starter character and outfit presets for Reze and Yor. Use it as a reference or create your own trees with the editor.

<details>
<summary><strong>JSON format</strong> (optional)</summary>

Each entry supports three fields: `positive`, `negative`, and `children`.

```json
{
  "Reze": {
    "positive": "1girl, solo, reze \\(chainsaw man\\)",
    "negative": "",
    "children": {
      "Default": {
        "positive": "(white sleeveless blouse:1.2), black shorts",
        "negative": "apron",
        "children": {}
      }
    }
  }
}
```

Category names must be unique within the same branch.

**Parentheses and prompt weights**

The Creator preserves unescaped parentheses for prompt weighting and normalizes escaped parentheses for literal tags.

| Input in Creator | Saved JSON text |
| :--- | :--- |
| `(white blouse:1.2)` | `(white blouse:1.2)` |
| `reze \(chainsaw man\)` | `reze \\(chainsaw man\\)` |
| `reze \\(chainsaw man\\)` | `reze \\(chainsaw man\\)` |

JSON requires two backslashes to represent one literal backslash in the actual prompt.

</details>
