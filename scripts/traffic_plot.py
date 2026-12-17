"""Shared plotting defaults for the Chinese classroom figures."""
import matplotlib as mpl

mpl.use("Agg")
import matplotlib.pyplot as plt

NAVY, TEAL, ORANGE = "#133758", "#087e79", "#bd5320"
mpl.rcParams.update({
    "font.sans-serif": ["Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC",
                        "Source Han Sans SC", "SimHei", "DejaVu Sans"],
    "font.size": 11, "axes.spines.top": False, "axes.spines.right": False,
    "axes.edgecolor": "#9aafbc", "axes.labelcolor": "#213954",
    "xtick.color": "#456079", "ytick.color": "#456079",
    "axes.unicode_minus": False, "legend.frameon": False,
})
