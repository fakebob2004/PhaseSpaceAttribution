"""Four independent teaching models. No calibration to a real city or platform."""

import numpy as np

SEEDS = range(1, 21)


def signal_times(arrivals, lights, offset_step):
    """FIFO point queues. 96 s of free driving, 45 green slots per 90 s cycle."""
    travel = 96 // lights
    if lights * travel != 96:
        raise ValueError("Light spacing must be an integer number of seconds")
    times = np.asarray(arrivals, dtype=int)
    for junction in range(lights):
        offset = junction * offset_step
        # Convert arrival times to indices of the earliest available green slots.
        cycle, phase = np.divmod(times + travel - offset, 90)
        slots = cycle * 45 + np.minimum(phase, 45)
        # Enforce departure[i] >= departure[i-1] + 1 in green-slot coordinates.
        order = np.arange(len(times))
        slots = order + np.maximum.accumulate(slots - order)
        times = offset + 90 * (slots // 45) + slots % 45
    return times


def signal_scan():
    rows = []
    arrivals = [np.flatnonzero(np.random.default_rng(s).random(1800) < .42) for s in SEEDS]
    for lights in (1, 2, 4, 8):
        travel = 96 // lights
        for policy, step in [('aligned', travel), ('simultaneous', 0), ('late', travel + 5)]:
            waits = [np.mean(signal_times(a, lights, step) - a - 96) for a in arrivals]
            rows.append(dict(lights=lights, policy=policy, wait=np.mean(waits)))
    return rows


def grid_step(grid):
    """One Biham–Middleton–Levine cycle. East moves first, north second."""
    moved = 0
    for car, axis in [(1, -1), (2, -2)]:
        move = (grid == car) & np.roll(grid == 0, -1, axis)
        moved = moved + move.sum(axis=(-2, -1))
        grid[move] = 0
        grid[np.roll(move, 1, axis)] = car
    return moved


def grid_scan(size, cycles=1000):
    # Same initial cell ordering per seed across densities and equal directional counts.
    densities = np.arange(2, 12) / 20
    half = np.rint(size**2 * densities / 2).astype(int)
    orders = np.array([np.random.default_rng(s).permutation(size**2) for s in SEEDS])
    grid = np.zeros((len(half), len(SEEDS), size**2), dtype=np.int8)
    for i, n in enumerate(half):
        np.put_along_axis(grid[i], orders[:, :2*n], np.tile([1, 2], n), axis=1)
    grid = grid.reshape(len(half), len(SEEDS), size, size)
    speed = np.zeros(grid.shape[:2])
    for t in range(cycles):
        moved = grid_step(grid)
        if t >= cycles - 100:
            speed += moved / (2 * half[:, None]) / 100
    np.testing.assert_array_equal((grid != 0).sum(axis=(-2, -1)), np.broadcast_to(
        2 * half[:, None], speed.shape))
    return [dict(size=size, density=float(d), speed=row.mean(), blocked=int((row == 0).sum()))
            for d, row in zip(densities, speed)]


def dispatch(demand, limit, lag, bias=0):
    """Two zones, 24 cars. A local trip or an empty relocation takes one round."""
    a = 12
    qa = qb = empty = served = 0
    wait_a = wait_b = 0
    differences = [0] * lag
    for t, (na, nb) in enumerate(demand):
        qa += int(na)
        qb += int(nb)
        differences.append(qa - qb)
        requested = differences[t] + bias
        shift = max(-a, -limit, min(24 - a, limit, requested))
        # Cars moving to the other zone cannot serve in this round.
        served_a = min(qa, a + min(shift, 0))
        served_b = min(qb, 24 - a - max(shift, 0))
        qa -= served_a
        qb -= served_b
        a += shift
        empty += abs(shift)
        served += served_a + served_b
        wait_a += qa
        wait_b += qb
    # Close arrivals and split the fleet evenly, paying one final relocation round.
    while qa or qb:
        shift = 12 - a
        sa, sb = min(qa, a, 12), min(qb, 24 - a, 12)
        qa -= sa
        qb -= sb
        served += sa + sb
        empty += abs(shift)
        a = 12
        wait_a += qa
        wait_b += qb
    assert served == demand.sum()
    total_a, total_b = demand.sum(axis=0)
    return dict(wait=(wait_a + wait_b) / served, a=wait_a / total_a, b=wait_b / total_b,
                empty=empty / served)


def dispatch_scan(tidal=False):
    rates = np.full((600, 2), 9)
    if tidal:
        # Keep total expected demand constant. Alternate the busy side every 60 rounds.
        rates[:, 0] = np.where(np.arange(600) // 60 % 2, 4, 14)
        rates[:, 1] = 18 - rates[:, 0]
    demands = [np.random.default_rng(s).poisson(rates) for s in SEEDS]
    rows = []
    for lag, bias in [(0, 0), (3, 0), (0, 2)]:
        for limit in (0, 1, 2, 4, 6, 8):
            runs = [dispatch(d, limit, lag, bias) for d in demands]
            means = {k: np.mean([r[k] for r in runs]) for k in runs[0]}
            rows.append(dict(tidal=int(tidal), lag=lag, bias=bias, limit=limit, **means))
    return rows


def flow(speed_kmh, headway, reserve):
    """Hypothetical steady flow. 6 m fixed spacing plus linear and quadratic terms."""
    v = np.asarray(speed_kmh) / 3.6
    return 3600 * v / (6 + headway * v + reserve * v**2 / (2 * 4))


def speed_scan():
    rows = []
    for headway in (1.0, 1.5, 2.0):
        for reserve in (0, .25, 1):
            speeds = np.arange(5, 121, 5)
            flows = flow(speeds, headway, reserve)
            best = np.argmax(flows)
            rows.append(dict(headway=headway, reserve=reserve, speed=int(speeds[best]),
                             flow=flows[best], at60=flow(60, headway, reserve)))
    return rows


if __name__ == "__main__":
    for scan in [signal_scan(), dispatch_scan(), dispatch_scan(True), speed_scan(),
                 grid_scan(24), grid_scan(32)]:
        for row in scan:
            print("  ".join(f"{k}={v:.4g}" if isinstance(v, float) else f"{k}={v}"
                            for k, v in row.items()))
