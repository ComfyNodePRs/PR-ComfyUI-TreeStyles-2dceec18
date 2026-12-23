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
    return web.json_response(load_tree(filename))


__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]
