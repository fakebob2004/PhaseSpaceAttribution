"""Recompute the nine pilot comparisons and render a common overview."""

import json
from pathlib import Path
import subprocess

import numpy as np

from route_choice import bifurcation
from traffic_plot import NAVY, ORANGE, TEAL, plt
from traffic_scenarios import dispatch_scan, flow, grid_scan, signal_scan

ROOT = Path(__file__).resolve().parents[1]


def main():
    ca = json.loads(subprocess.check_output(["node", ROOT / "scripts/traffic_trials.cjs"]))
    fig, axes = plt.subplots(3, 3, figsize=(14.5, 11.7))
    fig.subplots_adjust(left=.064, right=.98, wspace=.32, hspace=.56, top=.945, bottom=.06)
    delay, choice, signal, grid, boss, taxi, slow, merge, limit = axes.flat
    labels = [
        ("旧消息会让行程变长吗？", "路况延迟（秒）", "行程 / 自由选路行程"),
        ("两条路能走出多少种周期？", "逐轮反应强度", "A 路份额"),
        ("加灯必然增加等待吗？", "信号灯数", "平均等待（秒）"),
        ("棋盘路网何时锁死？", "初始占用率", "每轮移动车辆比例"),
        ("老板省一秒，谁来付账？", "老板平均节省（秒）", "其他车合计增加（车秒）"),
        ("平台每轮该调几辆车？", "跨区调车上限（辆）", "乘客平均等待（轮）"),
        ("一成车变慢，其他人呢？", "标记车速度上限（格/秒）", "其他车平均行程（秒）"),
        ("并线后，车队少走多远？", "并线时后方净空（格）", "七车合计少走（米）"),
        ("车速越高，通过量越大？", "假设匀速（千米/时）", "单车道流量（辆/时）"),
    ]
    for i, (ax, (title, xlabel, ylabel)) in enumerate(zip(axes.flat, labels), 1):
        ax.set_title(f"{i:02}   {title}", loc="left", fontsize=14, color=NAVY, pad=13)
        ax.set(xlabel=xlabel, ylabel=ylabel)
        ax.set_axisbelow(True)
        ax.grid(axis="y", color="#dde6eb", linewidth=.7)
        ax.tick_params(labelsize=10)
        ax.set_prop_cycle(color=[TEAL, ORANGE, NAVY], linestyle=["-", "--", ":"])

    def series(ax, rows, x, y, label, marker="o"):
        ax.plot([r[x] for r in rows], [r[y] for r in rows],
                label=label, marker=marker, markersize=4, lw=2)

    for rows, label in zip(ca["delay"], ["基础版", "多车道版"]):
        delay.plot([r["delay"] for r in rows[1:-1]],
                   [r["time"]/rows[0]["time"] for r in rows[1:-1]], label=label, lw=2)
    delay.axhline(1, color=NAVY, linestyle=":", lw=1)
    choice.scatter(*bifurcation(), s=.28, alpha=.22, linewidths=0, color=TEAL)
    choice.set(xlim=(21, 36), ylim=(0, 1), xticks=[21, 25, 28, 31, 34, 36])
    signals = signal_scan()
    for key, label in [("aligned", "绿波"), ("simultaneous", "同时启绿"), ("late", "逐口晚 5 秒")]:
        series(signal, [r for r in signals if r["policy"] == key], "lights", "wait", label)
    signal.set_xticks([1, 2, 4, 8])
    for size in (24, 32):
        series(grid, grid_scan(size), "density", "speed", f"{size} × {size}")
    grid.set_ylim(-.04, 1.08)
    series(boss, ca["priority"], "saved", "extra", "改道上限")
    for r in ca["priority"][1:]:
        position = {1: (6, -14), 2: (8, -5), 4: (-9, -4), 8: (0, -20)}
        boss.annotate(f"最多 {r['budget']} 辆", (r["saved"], r["extra"]),
                      xytext=position[r["budget"]], ha="right" if r["budget"] >= 4 else "left",
                      textcoords="offset points", fontsize=10, color=NAVY)
    for tidal, label in [(True, "潮汐需求"), (False, "均衡需求")]:
        rows = [r for r in dispatch_scan(tidal) if r["bias"] == 0 and r["lag"] == 0]
        series(taxi, rows, "limit", "wait", label)
    for change, label in [(True, "允许换道"), (False, "禁止换道")]:
        series(slow, [r for r in ca["slow"] if r["change"] == change], "cap", "other", label)
    series(merge, ca["merge"], "gap", "lostMeters", "强制并线")
    merge.set_xticks([2, 4, 6, 8, 10, 12, 14])
    speeds = np.arange(5, 121)
    for reserve in [0, .25, 1]:
        limit.plot(speeds, flow(speeds, 1.5, reserve), label=f"余量系数 {reserve}", lw=2)
    for ax in [delay, signal, grid, taxi, slow, limit]:
        ax.legend(fontsize=10, loc="best")
    fig.savefig(ROOT / "docs/traffic_gallery.png", dpi=150)
    plt.close(fig)


if __name__ == "__main__":
    main()
