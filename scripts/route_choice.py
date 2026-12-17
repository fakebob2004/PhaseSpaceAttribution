"""Deterministic two-route learning experiment, independent of the traffic CAs.

Run PYTHONPATH=src python3 scripts/route_choice.py [--figure docs/route_choice.png].
See docs/TRAFFIC_PLAN.md for the model, units and scope of the numerical results.
"""

import argparse
from pathlib import Path

import numpy as np
from scipy.special import expit, logit

from phase_space_attribution import phase_portrait_2d

B = 0.4  # Equilibrium share of route A
RHO = 0.5  # Weight of previous cost memory
INITIAL = (-0.85, 0.0)  # Log odds of taking A, remembered cost difference


def step(z, memory, gain, pulse=None):
    """Move a share 'pulse' to A for this round only, then learn from actual costs."""
    share = expit(z)
    if pulse is not None:
        share = share + pulse
        if np.any((share < 0) | (share > 1)):
            raise ValueError("Infeasible route share after intervention")
    memory = RHO * memory + (1 - RHO) * (share - B)
    return z - gain * memory, memory


def advance(z, memory, gain, rounds):
    for _ in range(rounds):
        z, memory = step(z, memory, gain)
    return z, memory


def orbit(gain, initial=INITIAL, *, warmup=4000, rounds=40000):
    """Record log odds and estimate the largest exponent with a unit tangent vector."""
    z, memory = initial
    u, v = 1.0, 0.0
    total = 0.0
    trace = []
    for i in range(-warmup, rounds):
        x = expit(z)
        # Apply the Jacobian in the same update order as the map.
        v = RHO * v + (1 - RHO) * x * (1 - x) * u
        u = u - gain * v
        norm = np.hypot(u, v)
        u, v = u / norm, v / norm
        if i >= 0:
            trace.append(z)
            total += np.log(norm)
        z, memory = step(z, memory, gain)
    return np.asarray(trace), total / rounds


def period(trace, max_period=16, window=64):
    """Smallest matching lag in the final window of log odds, 0 if unresolved."""
    if len(trace) < window + max_period:
        raise ValueError("Too few samples for period check")
    result = np.zeros(trace.shape[1:], dtype=int)
    for p in range(1, max_period + 1):
        matches = np.all(np.abs(trace[-window:] - trace[-window-p:-p]) < 1e-7, axis=0)
        result[(result == 0) & matches] = p
    return result


def cost(x):
    """Flow-weighted mean of the two dimensionless linear route costs."""
    return (1 - B) * x**2 + B * (1 - x)**2


def intervention(pulse):
    """Apply one pulse in the high-A phase of the period-three orbit at gain 31."""
    z, memory = advance(-2.0, 0.0, 31, 4000)
    x = expit(z) + pulse
    state = step(z, memory, 31, pulse)
    tail, _ = orbit(31, state, warmup=500, rounds=1200)
    return x, int(period(tail)), cost(expit(tail)).mean()


def pulse_search():
    """Search both directions, in 0.1 percentage point steps, at each cycle phase."""
    z, memory = advance(-2.0, 0.0, 31, 4000)
    grid = np.arange(-100, 101) / 1000
    for _ in range(3):
        x = expit(z)
        feasible = grid[(x + grid >= 0) & (x + grid <= 1)]
        state = step(z, memory, 31, feasible)
        tail, _ = orbit(31, state, warmup=500, rounds=1200)
        switches = feasible[period(tail) == 4]
        yield x, min(switches, key=abs, default=None)
        z, memory = step(z, memory, 31)


def basin(resolution=480):
    """Classify a grid of initial conditions at gain 31, including unresolved points."""
    centers = (np.arange(resolution) + 0.5) / resolution
    z, memory = np.meshgrid(logit(centers), centers - B)
    z, memory = advance(z, memory, 31, 400)
    trace = []
    for _ in range(16):
        trace.append(z)
        z, memory = step(z, memory, 31)
    return period(np.array(trace), max_period=4, window=12)


def bifurcation():
    """Independent runs from the same initial state at each sampled gain."""
    gains = np.linspace(21, 36, 1501)
    z, memory = advance(*INITIAL, gains, 4000)
    rows = []
    for _ in range(240):
        rows.append(expit(z))
        z, memory = step(z, memory, gains)
    return np.tile(gains, len(rows)), np.ravel(rows)


def make_figure(path, trace):
    from traffic_plot import plt, NAVY as navy, TEAL as teal
    from matplotlib.colors import ListedColormap, LinearSegmentedColormap

    gold = "#efad53"
    fig, (left, mid, right) = plt.subplots(1, 3, figsize=(14.4, 4.65))
    fig.subplots_adjust(left=.052, right=.983, wspace=.31, top=.79, bottom=.17)
    for ax, title, note in [
        (left, "选路反应越强，周期如何改变？", "固定初态，逐列显示最后 240 轮"),
        (mid, "同样的路，两种长期节奏", "a = 31   /   金色为三周期，蓝色为四周期"),
        (right, "相邻两轮的选路偏好", "a = 66   /   颜色从蓝到橙表示上一轮偏好由低到高"),
    ]:
        ax.set_title(title, loc="left", color=navy, fontsize=15, pad=34)
        ax.text(0, 1.055, note, transform=ax.transAxes, color="#456079", fontsize=10)

    left.scatter(*bifurcation(), s=.24, alpha=.23, linewidths=0, color=teal)
    left.axvline(25, color=navy, lw=1, ls="--")
    left.text(25.35, .94, "首次失稳", color=navy, va="top")
    left.set(xlim=(21, 36), ylim=(0, 1), xticks=[21, 25, 28, 31, 34, 36],
             xlabel="反应强度  a", ylabel="选择 A 路的份额")

    periods = basin()
    image = np.where(periods == 3, 1, np.where(periods == 4, 2, 0))
    mid.imshow(image, origin="lower", extent=(0, 1, -B, 1-B), aspect="auto",
               cmap=ListedColormap(["#cccccc", gold, navy]), vmin=0, vmax=2,
               interpolation="nearest")
    mid.set(xlabel="初始 A 路份额", ylabel="初始成本差记忆")

    current, previous = phase_portrait_2d(trace, tau=1)
    ramp = LinearSegmentedColormap.from_list("preference", [navy, teal, "#da652f"])
    right.scatter(previous[1:], current[1:], c=previous[:-1], cmap=ramp,
                  s=.7, alpha=.55, linewidths=0)
    right.set(xlabel="本轮对数胜算  $z_n$", ylabel="下轮对数胜算  $z_{n+1}$")
    fig.savefig(path, dpi=160)
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--figure", type=Path, help="Save the three-panel figure")
    args = parser.parse_args()
    print("gain    period    mean x    mean cost    largest exponent per round")
    for gain in [20, 28, 31, 32, 66]:
        trace, exponent = orbit(gain)
        x = expit(trace)
        print(f"{gain:4} {int(period(trace)) or '—':>9} {x.mean():9.5f}"
              f" {cost(x).mean():12.5f} {exponent:12.5f}")
        if args.figure and gain == 66:
            make_figure(args.figure, trace)
    for z0 in [-4, -2, .5, 3]:
        _, exponent = orbit(66, (z0, 0))
        print(f"a=66, z0={z0:5}, largest exponent={exponent:.5f}")
    print("One-round shift at a=31, z0=-2 before warmup")
    for pulse in [0, -.031, .030, .031]:
        x, p, mean_cost = intervention(pulse)
        print(f"{pulse:+.1%} of all trips   x={x:.5f}   period={p}   cost={mean_cost:.5f}")
    for x, pulse in pulse_search():
        shift = "none" if pulse is None else f"{pulse:+.1%}"
        print(f"Before intervention x={x:.5f}   smallest shift to period 4 on grid: {shift}")


if __name__ == "__main__":
    main()
