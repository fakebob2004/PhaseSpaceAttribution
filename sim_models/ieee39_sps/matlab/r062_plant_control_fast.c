#define S_FUNCTION_NAME r062_plant_control_fast
#define S_FUNCTION_LEVEL 2

#include "simstruc.h"
#include "r062_plant_control_step.h"

static const char *const field_names[R062_PARAMETERS] = {
    "dt", "ka", "pm0", "vf0", "vth", "ks", "t1", "t2", "t3", "t4"
};

enum { STATE_WORK, CONFIG_WORK };

#if defined(MATLAB_MEX_FILE)
#define MDL_CHECK_PARAMETERS
static void mdlCheckParameters(SimStruct *S)
{
    size_t k;
    const mxArray *dialog = ssGetSFcnParam(S, 0);
    if (!mxIsStruct(dialog) || mxGetNumberOfElements(dialog) != 1) {
        ssSetErrorStatus(S, "R062 plant configuration must be a scalar structure.");
        return;
    }
    for (k = 0; k < R062_PARAMETERS; ++k) {
        const mxArray *field = mxGetField(dialog, 0, field_names[k]);
        if (field == NULL || !mxIsDouble(field) || mxIsComplex(field) ||
            mxIsSparse(field) || mxGetNumberOfElements(field) != 1 ||
            !isfinite(mxGetScalar(field))) {
            ssSetErrorStatus(S, "R062 plant configuration fields must be finite real scalars.");
            return;
        }
    }
    if (mxGetScalar(mxGetField(dialog, 0, "dt")) <= 0.0 ||
        mxGetScalar(mxGetField(dialog, 0, "ka")) == 0.0 ||
        mxGetScalar(mxGetField(dialog, 0, "t2")) == 0.0 ||
        mxGetScalar(mxGetField(dialog, 0, "t4")) == 0.0) {
        ssSetErrorStatus(S, "R062 plant sample time and recurrence divisors must be valid.");
    }
}
#endif

static void mdlInitializeSizes(SimStruct *S)
{
    int_T port;
    ssSetNumSFcnParams(S, 1);
    if (ssGetNumSFcnParams(S) != ssGetSFcnParamsCount(S)) {
        return;
    }
#if defined(MATLAB_MEX_FILE)
    mdlCheckParameters(S);
    if (ssGetErrorStatus(S) != NULL) {
        return;
    }
#endif
    ssSetSFcnParamTunable(S, 0, SS_PRM_NOT_TUNABLE);
    if (!ssSetNumInputPorts(S, 3) || !ssSetNumOutputPorts(S, 2)) {
        return;
    }
    for (port = 0; port < 3; ++port) {
        ssSetInputPortWidth(S, port, 1);
        ssSetInputPortDataType(S, port, SS_DOUBLE);
        ssSetInputPortRequiredContiguous(S, port, 1);
        ssSetInputPortDirectFeedThrough(S, port, 0);
    }
    for (port = 0; port < 2; ++port) {
        ssSetOutputPortWidth(S, port, 1);
        ssSetOutputPortDataType(S, port, SS_DOUBLE);
    }
    ssSetNumSampleTimes(S, 1);
    ssSetOperatingPointCompliance(S, USE_DEFAULT_OPERATING_POINT);

    if (!ssSetNumDWork(S, 2)) {
        return;
    }
    ssSetDWorkName(S, STATE_WORK, "state");
    ssSetDWorkWidth(S, STATE_WORK, R062_STATES);
    ssSetDWorkDataType(S, STATE_WORK, SS_DOUBLE);
    ssSetDWorkUsedAsDState(S, STATE_WORK, 1);
    ssSetDWorkName(S, CONFIG_WORK, "configuration");
    ssSetDWorkWidth(S, CONFIG_WORK, R062_PARAMETERS);
    ssSetDWorkDataType(S, CONFIG_WORK, SS_DOUBLE);
    ssSetDWorkUsedAsDState(S, CONFIG_WORK, 0);
}

static void mdlInitializeSampleTimes(SimStruct *S)
{
    const mxArray *dialog = ssGetSFcnParam(S, 0);
    ssSetSampleTime(S, 0, mxGetScalar(mxGetField(dialog, 0, "dt")));
    ssSetOffsetTime(S, 0, 0.0);
}

#define MDL_INITIALIZE_CONDITIONS
static void mdlInitializeConditions(SimStruct *S)
{
    size_t k;
    const mxArray *dialog = ssGetSFcnParam(S, 0);
    real_T *configuration = (real_T *)ssGetDWork(S, CONFIG_WORK);
    for (k = 0; k < R062_PARAMETERS; ++k) {
        configuration[k] = mxGetScalar(mxGetField(dialog, 0, field_names[k]));
    }
    r062_initialize(configuration, (real_T *)ssGetDWork(S, STATE_WORK));
}

static void mdlOutputs(SimStruct *S, int_T tid)
{
    (void)tid;
    r062_output((const real_T *)ssGetDWork(S, STATE_WORK),
                ssGetOutputPortRealSignal(S, 0), ssGetOutputPortRealSignal(S, 1));
}

#define MDL_UPDATE
static void mdlUpdate(SimStruct *S, int_T tid)
{
    (void)tid;
    r062_update((const real_T *)ssGetDWork(S, CONFIG_WORK),
                (real_T *)ssGetDWork(S, STATE_WORK),
                *ssGetInputPortRealSignal(S, 0),
                *ssGetInputPortRealSignal(S, 1),
                *ssGetInputPortRealSignal(S, 2));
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
