# ComfyUI-TreeStyles

<p align="center">
  <img src="https://raw.githubusercontent.com/SuperMegaMan97/ComfyUI-TreeStyles/main/icon.webp" alt="ComfyUI-TreeStyles icon" width="256" />
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/SuperMegaMan97/ComfyUI-TreeStyles/main/example.webp" alt="ComfyUI-TreeStyles icon" width="256" />
</p>

**Build, organize, and reuse prompts with a clickable style tree.**

ComfyUI-TreeStyles adds two lightweight custom nodes for managing hierarchical positive and negative prompts. Create reusable character presets, outfits, expressions, poses, and other styles without manually editing JSON.

## Features

- **Hierarchical presets** — organize tags into nested categories and options.
- **Clickable selection** — combine multiple branches to build a prompt.
- **Cumulative tags** — inherit tags from parent entries and automatically remove duplicates.
- **Visual editor** — create and save new style trees directly in ComfyUI.
- **Live preview** — see your positive and negative prompts before running the workflow.

## Installation

1. Download or clone this repository into your ComfyUI `custom_nodes` directory.
2. Make sure the repository is structured like this:

   ```text
   ComfyUI/
   └── custom_nodes/
       └── ComfyUI-TreeStyles/
           ├── __init__.py
           ├── nodes.py
           ├── json_creator.py
           ├── example.json
           └── web/
   ```

3. Restart ComfyUI and refresh your browser.

No additional Python packages are required beyond those provided by ComfyUI.

## Nodes

Both nodes are available under the **Tree Styles** category.

| Node | Description | Outputs |
| :--- | :--- | :--- |
| **Tree Styles** | Browse a JSON style tree, select options, and generate cumulative prompts. | `+Prompt`, `-Prompt` (STRING) |
| **Tree Styles Creator** | Create and save your own style trees using an expandable editor. | None |

### Tree Styles

1. Add the **Tree Styles** node.
2. Select a JSON file from the dropdown.
3. Click categories and options to expand and combine their tags.
4. Connect the positive and negative prompt outputs to your workflow.

Use **Refresh JSON** to discover new or updated files, or **Clear Selection** to reset your selections.

### Tree Styles Creator

1. Add the **Tree Styles Creator** node.
2. Enter an entry name and, optionally, its positive and negative tags.
3. Add child entries or sibling options using the automatically generated text fields.
4. Enter a filename and queue the workflow to save your JSON.
5. Refresh the **Tree Styles** node and select the new file.

Entries without tags act as categories. To remove an entry and its descendants, clear its name and click outside the field.

> [!NOTE]
> Files are saved in the repository folder. Saving to an existing filename replaces that file. An empty editor skips saving.

## Style structure

A style tree can be organized however you like. For example:

```text
Reze
├── Outfit
│   ├── Default
│   │   ├── Legs
│   │   └── Shoes
│   └── Cafe
└── Expression
    ├── Happy
    └── Neutral
```

Selecting an option includes its parent tags, allowing you to build detailed prompts without repeating common tags.

The included `example.json` contains starter presets for Reze and Yor. Use it as a reference, or create your own trees with the editor.

<details>
<summary><strong>JSON format</strong> (optional)</summary>

Each entry supports three fields: `positive`, `negative`, and `children`.

```json
{
  "Reze": {
    "positive": "1girl, solo, reze \\(chainsaw man\\)",
    "negative": "",
    "children": {
      "Outfit": {
        "positive": "",
        "negative": "",
        "children": {
          "Default": {
            "positive": "white sleeveless blouse, black shorts",
            "negative": "apron",
            "children": {}
          }
        }
      }
    }
  }
}
```

The Creator automatically escapes literal parentheses in prompt tags. In JSON, a literal prompt backslash is represented by two backslashes: `\\(` and `\\)`.

</details>
