from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

from .json_creator import TreeStylesCreator

BASE_DIR = Path(__file__).parent


def list_json_files() -> list[str]:
    return sorted(p.name for p in BASE_DIR.glob("*.json") if p.is_file() and p.resolve().parent == BASE_DIR.resolve())


def load_tree(filename: str, *, strict: bool = False) -> dict[str, Any]:
    path = (BASE_DIR / Path(filename).name).resolve()
    if path.parent != BASE_DIR.resolve() or not path.is_file():
        if strict:
            raise FileNotFoundError(filename)
        return {}
    with path.open("r", encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, dict):
        if strict:
            raise ValueError("Expected a JSON object.")
        return {}
    return data


def _split_tags(text: str) -> list[str]:
    return [t.strip() for t in text.split(",") if t.strip()]


def _clean_prefix(text: str) -> str:
    return text.strip().rstrip(", \t\r\n")


class TreeStyles:
    @classmethod
    def INPUT_TYPES(cls):
        files = list_json_files() or ["example.json"]
        default_file = "example.json" if "example.json" in files else files[0]
        return {
            "required": {
                "style_file": (files, {"default": default_file}),
                "selected_paths": ("STRING", {"default": "[]", "multiline": False}),
            },
            "optional": {
                "+Prompt": ("STRING", {"forceInput": True, "default": ""}),
                "-Prompt": ("STRING", {"forceInput": True, "default": ""}),
            },
        }

    @classmethod
    def IS_CHANGED(cls, style_file: str, selected_paths: str = "[]", **prefixes):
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

    def generate(self, style_file: str, selected_paths: str = "[]", **prefixes):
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

        pos_prefix = _clean_prefix(prefixes.get("+Prompt", ""))
        neg_prefix = _clean_prefix(prefixes.get("-Prompt", ""))
        positive = ", ".join(filter(None, (pos_prefix, pos_out)))
        negative = ", ".join(filter(None, (neg_prefix, neg_out)))

        return {
            "ui": {"positive_prefix": [pos_prefix], "negative_prefix": [neg_prefix]},
            "result": (positive, negative),
        }


NODE_CLASS_MAPPINGS = {
    "TreeStyles": TreeStyles,
    "TreeStylesJSONCreator": TreeStylesCreator,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "TreeStyles": "Tree Styles",
    "TreeStylesJSONCreator": "Tree Styles Creator",
}
