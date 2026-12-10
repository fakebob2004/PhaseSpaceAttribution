function report = r062_verify_motor_control_fast(stage)
% Verify the C execution of the original discrete controller at 20 us.
here = fileparts(mfilename('fullpath'));
mex('-R2018a','-outdir',stage,'CFLAGS=$CFLAGS -std=c99 -ffp-contract=off', ...
    fullfile(here,'r062_motor_control_fast.c'));
addpath(stage,'-begin');
dt = 20e-6;
t = (0:20000)'*dt;
omega = 376.991*(.985 - .17*sin(2*pi*1.1*t));
scale = 1 - .46*(t >= .14 & t < .35) - .36*(t >= .105 & t < .125);
v = 20e3*scale.*cos(2*pi*60*t + [0 -2*pi/3 2*pi/3]);
cfg = struct('dt',dt,'tm0_nm',23517,'omega_sync_mech',376.991,'omega0_pu',.985, ...
    'v_pk_base',20e3,'uv_enabled',true,'uv_pickup_pu',.78,'uv_delay_s',.15,'torque_mode','quadratic');
modes = {'quadratic','pure_quadratic','constant'};
max_torque = 0;
max_state = 0;
full_timings = zeros(numel(modes),2);
max_resume_s = 0;
for k = 1:numel(modes)
    cfg.torque_mode = modes{k};
    cfg.uv_enabled = k ~= 3;
    [a,ta] = run_arm('R062_MOTOR_M',cfg,t,omega,v,false);
    [b,tb,replay] = run_arm('R062_MOTOR_C',cfg,t,omega,v,true);
    full_timings(k,:) = [ta tb];
    max_torque = max(max_torque,max(abs(a.torque.Data-b.torque.Data),[],'all'));
    astate = a.xout.getElement(1).Values;
    bstate = b.xout.getElement(1).Values;
    max_state = max(max_state,max(abs(astate.Data-bstate.Data),[],'all'));
    assert(isequal(a.contactor.Data,b.contactor.Data),'Contactor state differs at native step.');
    assert(any(b.contactor.Data==0)==cfg.uv_enabled,'Harness did not exercise the expected UVLS state.');
    keep = b.torque.Time >= .10-1e-12;
    expected = b.torque.Time(keep);
    max_resume_s = max(max_resume_s,max(abs(replay.torque.Time-expected)));
    assert(max(abs(replay.torque.Data-b.torque.Data(keep)))<=1e-8 && ...
        isequal(replay.contactor.Data,b.contactor.Data(keep)),'C controller operating-point replay changed.');
end
assert(max_torque<=1e-8 && max_state<=1e-8 && max_resume_s<1e-12);
report = struct('passed',true,'release',version('-release'),'step_s',dt, ...
    'max_torque_error_nm',max_torque,'max_state_error',max_state,'max_resume_clock_error_s',max_resume_s, ...
    'exact_contactor_samples',true,'full_timings_s',full_timings, ...
    'binary_sha256',file_hash(fullfile(stage,['r062_motor_control_fast.' mexext])));
names = {'r062_motor_control_fast.c','r062_motor_control.m','r062_verify_motor_control_fast.m'};
report.source_files = struct('path',names,'sha256',cellfun(@(x) file_hash(fullfile(here,x)),names,'UniformOutput',false));
f = fopen(fullfile(stage,'r062_motor_mex_validation.json'),'wt');
assert(f>=0);
fprintf(f,'%s\n',jsonencode(report));
fclose(f);
disp(jsonencode(report));
end

function [out,elapsed,replay] = run_arm(model,cfg,t,w,v,fast)
new_system(model);
cleanup = onCleanup(@() close_system(model,0));
set_param(model,'SolverType','Fixed-step','Solver','FixedStepDiscrete','FixedStep','2e-5', ...
    'StopTime','0.4','SaveTime','off','SaveOutput','off','SaveState','on','StateSaveName','xout', ...
    'SaveFormat','Dataset','ReturnWorkspaceOutputs','on');
ws = get_param(model,'ModelWorkspace');
assignin(ws,'cfg',cfg);
assignin(ws,'w',[t w]);
assignin(ws,'v',[t v]);
blk = [model '/Controller'];
lib = 'simulink/User-Defined Functions/';
if fast
    add_block([lib 'S-Function'],blk,'FunctionName','r062_motor_control_fast','Parameters','cfg');
else
    add_block([lib 'Level-2 MATLAB S-Function'],blk,'FunctionName','r062_motor_control','Parameters','cfg');
end
input = {'w','v'};
output = {'torque','contactor'};
for k = 1:2
    add_block('simulink/Sources/From Workspace',[model '/' input{k}], ...
        'VariableName',input{k},'SampleTime','2e-5','Interpolate','off','OutputAfterFinalValue','Holding final value');
    add_line(model,[input{k} '/1'],sprintf('Controller/%d',k));
    add_block('simulink/Sinks/To Workspace',[model '/' output{k}], ...
        'VariableName',output{k},'SaveFormat','Timeseries');
    add_line(model,sprintf('Controller/%d',k),[output{k} '/1']);
end
clock = tic;
out = sim(model);
elapsed = toc(clock);
if fast
    setup = Simulink.SimulationInput(model);
    setup = setup.setModelParameter('StopTime','0.10','SaveFinalState','on','SaveOperatingPoint','on');
    prefix = sim(setup);
    setup = Simulink.SimulationInput(model);
    setup = setup.setInitialState(prefix.xFinal);
    replay = sim(setup.setModelParameter('StartTime','0.10','StopTime','0.4'));
end
end

function hex = file_hash(path)
f = fopen(path,'rb');
assert(f>=0,'Cannot hash %s.',path);
cleanup = onCleanup(@() fclose(f));
data = fread(f,inf,'*uint8');
md = java.security.MessageDigest.getInstance('SHA-256');
md.update(typecast(data,'int8'));
hex = lower(reshape(dec2hex(typecast(md.digest(),'uint8'),2).',1,[]));
end
