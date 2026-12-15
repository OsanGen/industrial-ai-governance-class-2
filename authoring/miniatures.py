"""Local illustrations shared by the teaching pages. Labels stay in HTML or SVG."""

from html import escape


# Keep the large scenes identical to the corresponding agenda stations.
STATIONS = {"inspection", "edge", "review"}
OBJECTS = {
    "camera", "lidar", "vibration", "notes", "defects", "intersection", "offline",
    "fleet", "folder", "layers", "cutaway", "storage", "timer", "gate", "lock",
    "bench", "dossier", "inference",
}


def miniature(name, style="miniature", *, alt="", element_id="", shared=""):
    if name in STATIONS:
        path, width, height = f"opening/osan-{name}", 1536, 1024
    elif name in OBJECTS:
        path, width, height = f"meridian/{name}", 1080, 720
    else:
        raise ValueError(f"Unknown factory miniature: {name}")
    identifier = f' id="{escape(element_id)}"' if element_id else ""
    share = f' data-shared="{escape(shared)}"' if shared else ""
    return (f'<img{identifier} class="{style}" src="assets/{path}.webp" width="{width}" '
            f'height="{height}" alt="{escape(alt)}"{share}>')
