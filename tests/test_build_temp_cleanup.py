"""A failed or interrupted build leaves no hidden temp folder in web/public/.

build_hazard (.tiles-*, .cells-*) and build_services (.grid-*) write into a hidden mkdtemp folder and
publish() renames it. A failure in between used to leave the folder behind, which the deploy guard
(web/scripts/check_public_dirs.mjs) then refuses. No data needed: the heavy steps are stubbed.
"""

import json
import sys
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import pytest
from rasterio import Affine

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import build_hazard as bh  # noqa: E402
import build_services as bs  # noqa: E402


def boom(*_args, **_kwargs):
    raise RuntimeError("simulated failure")


def hidden(directory: Path) -> list[str]:
    return sorted(p.name for p in directory.iterdir() if p.name.startswith("."))


@pytest.fixture
def hazard_env(tmp_path, monkeypatch):
    src = tmp_path / "src"
    src.mkdir()
    (src / "fetch.json").write_text(json.dumps({}))
    out = tmp_path / "public"
    monkeypatch.setattr(bh.cfg, "PUBLIC_DIR", out)
    monkeypatch.setattr(bh, "load_classes", lambda source: (np.zeros((4, 4), np.uint8), Affine.identity(), None))
    return SimpleNamespace(cache_dir=lambda: src), out


def test_hazard_tiles_failure_leaves_no_temp_folder(hazard_env, monkeypatch):
    source, out = hazard_env
    monkeypatch.setattr(bh, "write_tiles", boom)
    with pytest.raises(RuntimeError, match="simulated failure"):
        bh.build(source)
    assert list(out.iterdir()) == []


def test_hazard_cells_failure_leaves_no_temp_folder(hazard_env, monkeypatch):
    source, out = hazard_env

    def tiles(classes, transform, crs, source, directory):
        (directory / "0").mkdir()
        (directory / "0" / "0.png").write_bytes(b"png")
        return 1

    monkeypatch.setattr(bh, "write_tiles", tiles)
    monkeypatch.setattr(bh, "write_cells", boom)
    with pytest.raises(RuntimeError, match="simulated failure"):
        bh.build(source)
    # The tiles were published before the failure; only the cells' temp folder must go.
    assert hidden(out) == []
    assert [p.name.split("-")[0] for p in out.iterdir()] == ["hazard"]


def test_interrupt_also_removes_the_temp_folder(hazard_env, monkeypatch):
    source, out = hazard_env

    def interrupted(*_args):
        raise KeyboardInterrupt

    monkeypatch.setattr(bh, "write_tiles", interrupted)
    with pytest.raises(KeyboardInterrupt):
        bh.build(source)
    assert list(out.iterdir()) == []


def test_services_grid_failure_leaves_no_temp_folder(tmp_path, monkeypatch):
    out = tmp_path / "public"
    monkeypatch.setattr(bs.cfg, "PUBLIC_DIR", out)
    monkeypatch.setattr(bs, "write_grid", boom)
    with pytest.raises(RuntimeError, match="simulated failure"):
        bs.publish_grid({}, None, None)
    assert list(out.iterdir()) == []
