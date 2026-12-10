#ifndef R062_PLANT_CONTROL_STEP_H
#define R062_PLANT_CONTROL_STEP_H

#include <math.h>

enum r062_plant_parameter {
    R062_DT, R062_KA, R062_PM0, R062_VF0, R062_VTH, R062_KS,
    R062_T1, R062_T2, R062_T3, R062_T4, R062_PARAMETERS
};

enum { R062_STATES = 9 };

static double r062_clip(double value, double lower, double upper)
{
    return fmin(fmax(value, lower), upper);
}

static void r062_initialize(const double c[R062_PARAMETERS], double x[R062_STATES])
{
    x[0] = x[1] = x[2] = 0.0;
    x[3] = c[R062_VF0] / c[R062_KA];
    x[4] = c[R062_VF0];
    x[5] = x[6] = x[7] = x[8] = c[R062_PM0];
}

static void r062_output(const double x[R062_STATES], double *pm, double *vf)
{
    *pm = x[6] * 0.2 + x[7] * 0.4 + x[8] * 0.4;
    *vf = x[4];
}

static void r062_update(const double c[R062_PARAMETERS], double x[R062_STATES],
                        double omega, double vd, double vq)
{
    const double dt = c[R062_DT];
    const double domega = omega - 1.0;
    const double v = hypot(vd, vq);

    const double washout = c[R062_KS] * (domega - x[0]);
    const double p1 = x[1] + c[R062_T1] / c[R062_T2] * (washout - x[1]);
    const double p2 = x[2] + c[R062_T3] / c[R062_T4] * (p1 - x[2]);
    const double pss = r062_clip(p2, -0.2, 0.2);

    const double e = r062_clip(c[R062_VTH] + c[R062_VF0] / c[R062_KA] - v + pss,
                               -0.1, 0.1);
    const double lead = x[3] + 0.1 * (e - x[3]);
    const double vf = r062_clip(c[R062_KA] * lead, -5.0 * v, 5.0 * v);
    const double valve_rate = r062_clip((c[R062_PM0] - 20.0 * domega - x[5]) / 0.075,
                                        -1.0, 0.6786);

    /* Cache the old-state derivatives for each simultaneously updated group. */
    const double dx0 = (domega - x[0]) / 10.0;
    const double dx1 = (washout - x[1]) / c[R062_T2];
    const double dx2 = (p1 - x[2]) / c[R062_T4];
    const double dx3 = (e - x[3]) / 10.0;
    const double dx4 = (vf - x[4]) / 0.015;
    const double dx6 = (x[5] - x[6]) / 0.3;
    const double dx7 = (x[6] - x[7]) / 10.0;
    const double dx8 = (x[7] - x[8]) / 0.6;

    x[0] += dt * dx0;
    x[1] += dt * dx1;
    x[2] += dt * dx2;
    x[3] += dt * dx3;
    x[4] += dt * dx4;
    x[6] += dt * dx6;
    x[7] += dt * dx7;
    x[8] += dt * dx8;
    x[5] = r062_clip(x[5] + dt * valve_rate, 0.0, 0.9);
}

#endif
