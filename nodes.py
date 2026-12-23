from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

from .json_creator import TreeStylesCreator

BASE_DIR = Path(__file__).parent


def list_json_files() -> list[str]:
    files = sorted(p.name for p in BASE_DIR.glob("*.json"))
    return files if files else ["example.json"]


def load_tree(filename: str) -> dict[str, Any]:
    path = (BASE_DIR / Path(filename).name).resolve()
    if path.parent != BASE_DIR.resolve() or not path.exists():
        return {}
    with path.open("r", encoding="utf-8") as f:
        data = json.load(f)
    return data if isinstance(data, dict) else {}


def _split_tags(text: str) -> list[str]:
    return [t.strip() for t in text.split(",") if t.strip()]


class TreeStyles:
    @classmethod
    def INPUT_TYPES(cls):
        files = list_json_files()
        default_file = "example.json" if "example.json" in files else files[0]
        return {
            "required": {
                "style_file": (files, {"default": default_file}),
                "selected_paths": ("STRING", {"default": "[]", "multiline": False}),
            },
        }

    @classmethod
    def IS_CHANGED(cls, style_file: str, selected_paths: str = "[]"):
        path = (BASE_DIR / Path(style_file).name).resolve()
        if path.parent != BASE_DIR.resolve():
            return ""
        try:
            return hashlib.sha256(path.read_bytes()).hexdigest()
        except OSError:
            return ""

    RETURN_TYPES = ("STRING", "STRING")
    RETURN_NAMES = ("+Prompt", "-Prompt")
    FUNCTION = "generate"
    CATEGORY = "Tree Styles"

    def generate(self, style_file: str, selected_paths: str = "[]"):
        tree = load_tree(style_file)

        try:
            paths = json.loads(selected_paths) if selected_paths else []
            if not isinstance(paths, list):
                paths = []
        except (TypeError, ValueError):
            paths = []

        pos_tags: list[str] = []
        neg_tags: list[str] = []

        for path in paths:
            if not isinstance(path, list):
                continue
            current_map = tree
            for key in path:
                if not isinstance(key, str) or not isinstance(current_map, dict) or key not in current_map:
                    break
                node = current_map[key]
                if isinstance(node, dict):
                    pos_tags.extend(_split_tags(str(node.get("positive", ""))))
                    neg_tags.extend(_split_tags(str(node.get("negative", ""))))
                    current_map = node.get("children", {})
                else:
                    break

        pos_out = ", ".join(dict.fromkeys(pos_tags))
        neg_out = ", ".join(dict.fromkeys(neg_tags))

        return (pos_out, neg_out)


NODE_CLASS_MAPPINGS = {
    "TreeStyles": TreeStyles,
    "TreeStylesJSONCreator": TreeStylesCreator,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "TreeStyles": "Tree Styles",
    "TreeStylesJSONCreator": "Tree Styles Creator",
}
