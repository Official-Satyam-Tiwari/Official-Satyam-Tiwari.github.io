"""Browser glue for ROOT Viewer: runs in Pyodide on top of core.py.

The file the user picks is written to Pyodide's in-memory file system;
it never leaves their computer.
"""
import base64
import json
import io

import matplotlib

matplotlib.use("Agg")
import numpy as np  # noqa: E402
from matplotlib.colors import LogNorm  # noqa: E402
from matplotlib.figure import Figure  # noqa: E402

import core  # noqa: E402

COLORS = {"Blue": "#1F5FBF", "Red": "#C0392B", "Green": "#1E8449", "Orange": "#D35400",
          "Purple": "#7D3C98", "Black": "#111111"}
FILE = "/tmp/input.root"
_last = {}


def objects():
    """Trees and stored histograms as [[name, kind]] with kind 'tree', 'TH1' or 'TH2'."""
    out = [[t, "tree"] for t in core.list_trees(FILE)]
    out += [[h, f"TH{d}"] for h, d in core.list_histograms(FILE)]
    return out


def branches(tree):
    import uproot
    with uproot.open(FILE) as f:
        n = f[tree].num_entries
    return core.list_branches(FILE, tree), n


def _fmt(v):
    if isinstance(v, (int, np.integer)):
        return f"{v:,}"
    return "-" if v != v else f"{v:.4g}"


def _stat_box(ax, title, stats):
    lines = [title] + [f"{k:<10}{_fmt(v):>12}" for k, v in stats.items()]
    ax.text(0.98, 0.97, "\n".join(lines), transform=ax.transAxes, ha="right", va="top", family="monospace",
            fontsize=9, zorder=5, bbox=dict(boxstyle="square", facecolor="white", edgecolor="#444"))


def _draw_2d(fig, ax, counts, ex, ey, cmap, log_z):
    shown = np.ma.masked_less_equal(counts.T, 0)
    norm = LogNorm() if log_z and shown.count() else None
    mesh = ax.pcolormesh(ex, ey, shown, cmap=cmap, norm=norm)
    fig.colorbar(mesh, ax=ax, pad=0.02).set_label("Entries", fontweight="bold")


def _png(fig):
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=110)
    return base64.b64encode(buf.getvalue()).decode()


def _new_fig():
    fig = Figure(figsize=(8.4, 6))
    ax = fig.add_subplot(111)
    ax.tick_params(labelsize=11, direction="in", top=True, right=True, width=1.2, length=5)
    for s in ax.spines.values():
        s.set_linewidth(1.2)
    return fig, ax


def _labels(ax, title, xl, yl):
    ax.set_title(title, fontsize=14, fontweight="bold")
    ax.set_xlabel(xl, fontsize=12, fontweight="bold")
    ax.set_ylabel(yl, fontsize=12, fontweight="bold")


def plot(o):
    """Draw a plot from the options dict sent by the page. Returns (png_base64, status)."""
    o = json.loads(o)
    fig, ax = _new_fig()
    _last.clear()
    stats_on = o["stats"]
    if o["kind"] != "tree":
        arrays, stats = core.read_histogram(FILE, o["name"])
        if o["kind"] == "TH1":
            counts, edges = arrays
            ax.stairs(counts, edges, fill=True, color=COLORS[o["color"]], alpha=0.45)
            ax.stairs(counts, edges, color=COLORS[o["color"]], linewidth=1.8)
            ax.set_xlim(edges[0], edges[-1])
            ax.set_yscale("log" if o["logy"] else "linear")
            _labels(ax, o["name"], "x", "Entries")
        else:
            _draw_2d(fig, ax, *arrays, o["cmap"], o["logz"])
            _labels(ax, o["name"], "x", "y")
        if stats_on:
            _stat_box(ax, o["name"].split("/")[-1], stats)
        _last["arrays"] = arrays
        fig.tight_layout()
        return _png(fig), f"Stored {o['kind']} {o['name']}"

    limit = o["limit"] or None
    rx, ry = (o["xmin"], o["xmax"]), (o["ymin"], o["ymax"])
    mode = o["mode"]
    if mode == "1D Hist":
        data = core.read_branch(FILE, o["name"], o["x"], limit, o["cut"])
        edges = core.common_bins([data], o["xbins"], log=o["logx"], lo=rx[0], hi=rx[1])
        h = core.histogram_errors(data, edges, density=o["norm"])
        c = COLORS[o["color"]]
        ax.stairs(h.counts, h.edges, fill=True, color=c, alpha=0.45)
        ax.stairs(h.counts, h.edges, color=c, linewidth=1.8)
        if o["errors"]:
            ax.errorbar(h.centers, h.counts, yerr=h.errors, fmt="none", ecolor="#222", capsize=2, elinewidth=1)
        ax.set_xlim(edges[0], edges[-1])
        ax.set_xscale("log" if o["logx"] else "linear")
        ax.set_yscale("log" if o["logy"] else "linear")
        _labels(ax, o["name"], o["x"], "Density" if o["norm"] else "Entries")
        if stats_on:
            _stat_box(ax, o["x"], core.hist_stats(data, edges))
        _last["arrays"] = (h.counts, h.edges)
        n = data.size
    else:
        x, y = core.read_branches(FILE, o["name"], o["x"], o["y"], limit, o["cut"])
        if mode == "2D Hist":
            ex = core.common_bins([x], o["xbins"], log=o["logx"], lo=rx[0], hi=rx[1])
            ey = core.common_bins([y], o["ybins"], log=o["logy"], lo=ry[0], hi=ry[1])
            counts = np.histogram2d(x, y, bins=[ex, ey])[0]
            _draw_2d(fig, ax, counts, ex, ey, o["cmap"], o["logz"])
            if stats_on:
                inside = (x >= ex[0]) & (x <= ex[-1]) & (y >= ey[0]) & (y <= ey[-1])
                xi, yi = x[inside], y[inside]
                _stat_box(ax, f"{o['y']} vs {o['x']}", {
                    "Entries": int(x.size),
                    "Mean x": float(xi.mean()) if xi.size else float("nan"),
                    "Mean y": float(yi.mean()) if yi.size else float("nan"),
                    "Std Dev x": float(xi.std()) if xi.size else float("nan"),
                    "Std Dev y": float(yi.std()) if yi.size else float("nan"),
                })
            _last["arrays"] = (counts, ex, ey)
        else:
            keep = np.ones(x.size, bool)
            for arr, (lo, hi) in ((x, rx), (y, ry)):
                if lo is not None:
                    keep &= arr >= lo
                if hi is not None:
                    keep &= arr <= hi
            x, y = x[keep], y[keep]
            if x.size > 300_000:
                idx = np.random.default_rng(0).choice(x.size, 300_000, replace=False)
                x, y = x[idx], y[idx]
            ax.scatter(x, y, s=4, color=COLORS[o["color"]], alpha=0.6, edgecolors="none", rasterized=True)
        ax.set_xscale("log" if o["logx"] else "linear")
        ax.set_yscale("log" if o["logy"] else "linear")
        _labels(ax, o["name"], o["x"], o["y"])
        n = x.size
    fig.tight_layout()
    return _png(fig), f"Plotted {n:,} values" + (f" passing cut: {o['cut']}" if o["cut"] else "")


def csv():
    """CSV text of the last histogram, or '' if the last plot was a scatter."""
    if "arrays" not in _last:
        return ""
    buf = io.StringIO()
    a = _last["arrays"]
    core.write_csv(buf, a[0], *a[1:])
    return buf.getvalue()
