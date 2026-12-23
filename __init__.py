from aiohttp import web
from server import PromptServer

from .nodes import (
    NODE_CLASS_MAPPINGS,
    NODE_DISPLAY_NAME_MAPPINGS,
    list_json_files,
    load_tree,
)

WEB_DIRECTORY = "./web"


@PromptServer.instance.routes.get("/tree_styles/files")
async def get_files(request):
    return web.json_response({"files": list_json_files()})


@PromptServer.instance.routes.get("/tree_styles/data")
async def get_data(request):
    filename = request.query.get("file", "example.json")
    if filename not in list_json_files():
        raise web.HTTPNotFound(text="Style file not found.")
    try:
        return web.json_response(load_tree(filename, strict=True))
    except FileNotFoundError:
        raise web.HTTPNotFound(text="Style file not found.")
    except (OSError, ValueError):
        raise web.HTTPBadRequest(text="Could not read style JSON.")


__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]
