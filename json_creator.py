from __future__ import annotations

import json
import os
import re
import tempfile
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
GROUP_NAMES = {
    "outfit", "outfits", "clothes", "clothing", "fit", "top", "tops",
    "bottom", "bottoms", "lower", "upper", "legs", "legwear", "shoes",
    "footwear", "hair", "hairstyle", "head", "neck", "neckwear", "hands",
    "accessories", "extra", "extras", "jewels", "weapons", "props", "pose",
    "poses", "expression", "expressions", "background", "backgrounds",
}
GENERIC_TAGS = {"1girl", "1boy", "solo", "1woman", "1man", "2girls", "2boys"}
INVALID_FILENAME = re.compile(r'[<>:"/\\|?*\x00-\x1f]')
WINDOWS_DEVICES = {"CON", "PRN", "AUX", "NUL", *(f"COM{i}" for i in range(1, 10)),
                   *(f"LPT{i}" for i in range(1, 10))}


def is_group(text: str, mode: str) -> bool:
    return mode == "group" or (
        mode == "auto" and (text.endswith(":") or text.casefold() in GROUP_NAMES)
    )


def auto_label(text: str, group: bool) -> str:
    if group:
        label = text.rstrip(":").strip()
    else:
        tags = [tag.strip() for tag in text.split(",") if tag.strip()]
        label = next((tag for tag in tags if tag.casefold() not in GENERIC_TAGS),
                     tags[0] if tags else text)
        label = re.sub(r"\s*\\?\(.*$", "", label).strip() or label
    return label[:1].upper() + label[1:]


def normalize_parentheses(tags: str) -> str:
    return re.sub(r"\\+([()])", lambda match: "\\" + match[1], tags)


def entry_fields(row: dict) -> tuple[str, str, str]:
    if "name" in row:
        fields = (row.get("name", ""), row.get("positive", ""), row.get("negative", ""))
        if not all(isinstance(field, str) for field in fields):
            raise ValueError("Tree entry fields must be text.")
        name, positive, negative = fields
        return name.strip(), positive.strip(), negative.strip()

    text, label, negative, mode = (
        row.get("text", ""), row.get("label", ""), row.get("negative", ""), row.get("mode", "auto")
    )
    if not all(isinstance(field, str) for field in (text, label, negative, mode)):
        raise ValueError("Tree entry fields must be text.")
    text, label, negative = text.strip(), label.strip(), negative.strip()
    if not text:
        return label, "", negative
    group = is_group(text, mode)
    return label or auto_label(text, group), "" if group else text, negative


def build_tree(rows: object, parent: tuple[str, ...] = (), depth: int = 0) -> dict:
    if not isinstance(rows, list):
        raise ValueError("Tree rows must be a list.")
    if depth > 64:
        raise ValueError("The tree is too deeply nested (maximum 64 levels).")
    result = {}
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("Invalid tree entry.")
        name, positive, negative = entry_fields(row)
        children = row.get("children", [])
        if not isinstance(children, list):
            raise ValueError("Invalid child entries.")
        if not name:
            if positive or negative or (children and build_tree(children, parent, depth + 1)):
                where = " / ".join(parent) or "root"
                raise ValueError(f"A blank entry at {where} still has tags or children. Enter a name or clear the entry and click away.")
            continue
        if name in result:
            where = " / ".join(parent) or "root"
            raise ValueError(f'Duplicate name "{name}" at {where}. Use unique names within a branch.')
        result[name] = {
            "positive": normalize_parentheses(positive),
            "negative": normalize_parentheses(negative),
            "children": build_tree(children, (*parent, name), depth + 1),
        }
    return result


def safe_filename(value: str) -> str:
    name = value.strip()
    if not name:
        raise ValueError("Enter a JSON filename.")
    if not name.lower().endswith(".json"):
        name += ".json"
    else:
        name = name[:-5] + ".json"
    stem = name[:-5]
    if (not stem or stem in {".", ".."} or stem.endswith((".", " "))
            or INVALID_FILENAME.search(name)
            or stem.split(".")[0].upper() in WINDOWS_DEVICES
            or len(name.encode("utf-8")) > 240):
        raise ValueError("Use a valid filename only, without folders or special characters.")
    return name


class TreeStylesCreator:
    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "editor_state": ("STRING", {"default": "[]", "multiline": False}),
            "filename": ("STRING", {"default": "styles.json", "multiline": False}),
        }}

    RETURN_TYPES = ()
    FUNCTION = "save_json"
    CATEGORY = "Tree Styles"
    OUTPUT_NODE = True

    @classmethod
    def IS_CHANGED(cls, editor_state, filename):
        return float("nan")

    def save_json(self, editor_state: str, filename: str):
        try:
            rows = json.loads(editor_state.strip() or "[]")
        except (ValueError, TypeError, AttributeError) as exc:
            raise ValueError("Invalid Tree Styles Creator editor state.") from exc

        tree = build_tree(rows)
        if not tree:
            return {"ui": {"saved_file": []}}

        name = safe_filename(filename)

        target = BASE_DIR / name
        if target.is_symlink() or target.resolve().parent != BASE_DIR.resolve():
            raise ValueError("The save destination must be inside Tree_Styles.")

        temp_path = None
        try:
            with tempfile.NamedTemporaryFile(
                mode="w", encoding="utf-8", dir=BASE_DIR,
                prefix=".tree_styles_", suffix=".tmp", delete=False
            ) as f:
                temp_path = Path(f.name)
                json.dump(tree, f, ensure_ascii=False, indent=2)
                f.write("\n")
            os.replace(temp_path, target)
        finally:
            if temp_path is not None:
                temp_path.unlink(missing_ok=True)

        return {"ui": {"saved_file": [name]}}
