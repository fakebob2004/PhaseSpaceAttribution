#define S_FUNCTION_NAME r062_motor_control_fast
#define S_FUNCTION_LEVEL 2

#include "simstruc.h"
#include <math.h>
#include <string.h>

enum { STATE_WORK, CONFIG_WORK };
enum { DT, TM0, SPEED_BASE, SPEED0, VOLTAGE_BASE, PICKUP, DELAY, UV_ENABLED, TORQUE, CONFIG_LEN };
enum { TM, CONTACT, FILTER, TIMER, TRIPPED, STATE_LEN };
static const char *const field_names[] = {
    "dt", "tm0_nm", "omega_sync_mech", "omega0_pu", "v_pk_base", "uv_pickup_pu", "uv_delay_s"
};

static void mdlInitializeSizes(SimStruct *S)
{
    int port;
    ssSetNumSFcnParams(S, 1);
    if (ssGetSFcnParamsCount(S) != 1) return;
    ssSetSFcnParamTunable(S, 0, SS_PRM_NOT_TUNABLE);
    if (!ssSetNumInputPorts(S, 2) || !ssSetNumOutputPorts(S, 2)) return;
    for (port = 0; port < 2; ++port) {
        ssSetInputPortWidth(S, port, port == 0 ? 1 : 3);
        ssSetInputPortDataType(S, port, SS_DOUBLE);
        ssSetInputPortRequiredContiguous(S, port, 1);
        ssSetInputPortDirectFeedThrough(S, port, 0);
        ssSetOutputPortWidth(S, port, 1);
        ssSetOutputPortDataType(S, port, SS_DOUBLE);
    }
    ssSetNumSampleTimes(S, 1);
    ssSetOperatingPointCompliance(S, USE_DEFAULT_OPERATING_POINT);
    if (!ssSetNumDWork(S, 2)) return;
    ssSetDWorkName(S, STATE_WORK, "state");
    ssSetDWorkWidth(S, STATE_WORK, STATE_LEN);
    ssSetDWorkDataType(S, STATE_WORK, SS_DOUBLE);
    ssSetDWorkUsedAsDState(S, STATE_WORK, 1);
    ssSetDWorkName(S, CONFIG_WORK, "configuration");
    ssSetDWorkWidth(S, CONFIG_WORK, CONFIG_LEN);
    ssSetDWorkDataType(S, CONFIG_WORK, SS_DOUBLE);
    ssSetDWorkUsedAsDState(S, CONFIG_WORK, 0);
}

static void mdlInitializeSampleTimes(SimStruct *S)
{
    const mxArray *p = ssGetSFcnParam(S, 0);
    ssSetSampleTime(S, 0, mxGetScalar(mxGetField(p, 0, "dt")));
    ssSetOffsetTime(S, 0, 0.0);
}

#define MDL_INITIALIZE_CONDITIONS
static void mdlInitializeConditions(SimStruct *S)
{
    int k;
    char mode[24];
    const mxArray *p = ssGetSFcnParam(S, 0);
    real_T *config = ssGetDWork(S, CONFIG_WORK);
    real_T *state = ssGetDWork(S, STATE_WORK);
    for (k = 0; k <= DELAY; ++k) {
        config[k] = mxGetScalar(mxGetField(p, 0, field_names[k]));
    }
    config[UV_ENABLED] = mxIsLogicalScalarTrue(mxGetField(p, 0, "uv_enabled"));
    if (mxGetString(mxGetField(p, 0, "torque_mode"), mode, sizeof(mode)) != 0) {
        ssSetErrorStatus(S, "Invalid R062 motor torque mode");
        return;
    }
    config[TORQUE] = strcmp(mode, "constant") == 0 ? 0 : (strcmp(mode, "pure_quadratic") == 0 ? 1 : 2);
    state[TM] = config[TM0];
    state[CONTACT] = 1.0;
    state[FILTER] = 1.0;
    state[TIMER] = 0.0;
    state[TRIPPED] = 0.0;
}

static void mdlOutputs(SimStruct *S, int_T tid)
{
    const real_T *state = ssGetDWork(S, STATE_WORK);
    (void)tid;
    *ssGetOutputPortRealSignal(S, 0) = state[TM];
    *ssGetOutputPortRealSignal(S, 1) = state[CONTACT];
}

#define MDL_UPDATE
static void mdlUpdate(SimStruct *S, int_T tid)
{
    const real_T *p = ssGetDWork(S, CONFIG_WORK);
    real_T *x = ssGetDWork(S, STATE_WORK);
    const real_T *v = ssGetInputPortRealSignal(S, 1);
    const double speed = *ssGetInputPortRealSignal(S, 0) / p[SPEED_BASE];
    const double ratio = fmax(0.0, speed) / fmax(p[SPEED0], 0.1);
    const double a = v[0]/p[VOLTAGE_BASE], b = v[1]/p[VOLTAGE_BASE], c = v[2]/p[VOLTAGE_BASE];
    const double va = (2.0/3.0) * (a - 0.5*b - 0.5*c);
    const double vb = (1.0/sqrt(3.0)) * (b - c);
    (void)tid;
    x[TM] = p[TM0];
    if (p[TORQUE] == 1) x[TM] *= ratio*ratio;
    if (p[TORQUE] == 2) x[TM] *= 0.2 + 0.8*(ratio*ratio);
    x[FILTER] += (p[DT]/(0.002 + p[DT])) * (hypot(va, vb) - x[FILTER]);
    if (p[UV_ENABLED] && !x[TRIPPED]) {
        if (x[FILTER] < p[PICKUP]) {
            x[TIMER] += p[DT];
            if (x[TIMER] >= p[DELAY]) x[TRIPPED] = 1.0;
        } else {
            x[TIMER] = 0.0;
        }
    }
    x[CONTACT] = x[TRIPPED] ? 0.0 : 1.0;
}

static void mdlTerminate(SimStruct *S)
{
    (void)S;
}

#ifdef MATLAB_MEX_FILE
#include "simulink.c"
#else
#include "cg_sfun.h"
#endif
