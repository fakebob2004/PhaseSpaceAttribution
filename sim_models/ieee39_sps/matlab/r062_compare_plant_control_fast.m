function report = r062_compare_plant_control_fast(scratch, parameter_file, ac_file)
% Rebuild in scratch and compare the unchanged MATLAB S-function to the C MEX.
% Electrical inputs are deterministic harness stimuli, with TB 736 controller
% parameters and the same 20 us step as native EMT production.
arguments
    scratch char
    parameter_file char
    ac_file char
end
here = fileparts(mfilename('fullpath'));
assert(isfolder(scratch),'Create an external scratch directory before compiling.');
mex('-R2018a','-outdir',scratch,'CFLAGS=$CFLAGS -std=c99 -ffp-contract=off', ...
    fullfile(here,'r062_plant_control_fast.c'));
addpath(scratch);
cleanup_path = onCleanup(@() rmpath(scratch));
p = jsondecode(fileread(parameter_file));
ac = jsondecode(fileread(ac_file));
dt = 20e-6;
clock = (0:round(1/dt))' * dt;
[config,inputs] = fixture(p,ac,clock,dt);
ref = 'r062_control_matlab_harness';
fast = 'r062_control_mex_harness';
build(ref,config,inputs,dt,clock(end),false);
cleanup_ref = onCleanup(@() close_system(ref,0));
build(fast,config,inputs,dt,clock(end),true);
cleanup_fast = onCleanup(@() close_system(fast,0));

left = sim(ref);
right = sim(fast);
records = cell(1,numel(config));
state_tol = 2e-12;
output_tol = 2e-12;
for k = 1:numel(config)
    pm = output_error(left,right,sprintf('pm_%d',k),clock);
    vf = output_error(left,right,sprintf('vf_%d',k),clock);
    a = state_history(left,ref,k,clock);
    b = state_history(right,fast,k,clock);
    max_state = max(abs(a - b),[],1);
    assert(all(isfinite(max_state)) && max(max_state) <= state_tol ...
        && max(pm,vf) <= output_tol,'Plant %d diverges beyond 2e-12 pu.',p.generators(k).bus);
    records{k} = struct('bus',p.generators(k).bus,'state_max_abs_error_pu',max_state, ...
        'mechanical_power_max_abs_error_pu',pm,'field_voltage_max_abs_error_pu',vf);
end

% Timed runs retain the same input/output path for both models. Full discrete
% state logging is used only for correctness and is disabled in both timers.
set_param(ref,'SaveState','off');
set_param(fast,'SaveState','off');
sim(ref); sim(fast);  % Warm both execution paths before starting the timer.
durations = zeros(3,2);
for trial = 1:3
    order = [1 2];
    if mod(trial,2)==0, order = fliplr(order); end
    models = {ref,fast};
    for k = order
        start = tic;
        sim(models{k});
        durations(trial,k) = toc(start);
    end
end
report = struct('comparison','same controller inputs, parameters and 20 us clock; controller-only harness', ...
    'samples',numel(clock),'step_s',dt,'duration_s',clock(end),'machines',[records{:}], ...
    'state_tolerance_pu',state_tol,'output_tolerance_pu',output_tol, ...
    'timings_s',durations,'matlab_median_s',median(durations(:,1)), ...
    'mex_median_s',median(durations(:,2)), ...
    'speedup_ratio',median(durations(:,1))/median(durations(:,2)), ...
    'matlab_release',version('-release'),'architecture',computer('arch'));
fid = fopen(fullfile(scratch,'r062_plant_control_comparison.json'),'wt');
assert(fid>=0,'Unable to write temporary benchmark report.');
cleanup_report = onCleanup(@() fclose(fid));
fprintf(fid,'%s\n',jsonencode(report,'PrettyPrint',true));
disp(jsonencode(report));
end

function [configs,recorded] = fixture(p,ac,t,dt)
    configs = cell(1,numel(p.generators));
    recorded = cell(1,numel(p.generators));
    for k = 1:numel(p.generators)
        g = p.generators(k);
        op = ac.generators([ac.generators.bus]==g.bus);
        pss = p.pss([p.pss.bus]==g.bus);
        v = op.v_pu*exp(1i*deg2rad(op.angle_deg));
        s = complex(op.p_mw,op.q_mvar)/g.mva;
        i = conj(s/v);
        eq = v+complex(g.ra_pu,g.xq_pu)*i;
        d = angle(eq);
        id = -imag(i*exp(-1i*d));
        vf0 = abs(eq)+(g.xd_pu-g.xq_pu)*id;
        pm0 = real(s)+g.ra_pu*abs(i)^2;
        configs{k} = struct('dt',dt,'ka',200,'pm0',pm0,'vf0',vf0,'vth',abs(v), ...
            'ks',pss.ks,'t1',pss.t1_s,'t2',pss.t2_s,'t3',pss.t3_s,'t4',pss.t4_s);
        running = t>=.1;
        % Positive and negative speed excursions, depressed and elevated
        % voltage, and rotation of the electrical dq input. First 0.1 s
        % remains at the original steady-state starting point.
        speed = 1 + running.*(.009*sin(2*pi*1.7*t+k/9) + .004*sin(2*pi*35*t)) ...
            + .021*(t>=.17 & t<.29) - .029*(t>=.39 & t<.48);
        envelope = abs(v)*(1 + running.*.006.*sin(2*pi*16*t+k/7) ...
            - .85*(t>=.22 & t<.28) + .18*(t>=.32 & t<.37));
        angle_dq = .2 + .17*sin(2*pi*4*t+k/3);
        recorded{k} = [t speed envelope.*cos(angle_dq) envelope.*sin(angle_dq)];
    end
end

function build(model,configs,recorded,dt,stop,compiled)
    new_system(model);
    set_param(model,'SolverType','Fixed-step','Solver','FixedStepDiscrete', ...
        'FixedStep',sprintf('%.17g',dt),'StopTime',sprintf('%.17g',stop), ...
        'SaveState','on','StateSaveName','xout','SaveFormat','Dataset', ...
        'SaveTime','off','SaveOutput','off','ReturnWorkspaceOutputs','on');
    ws = get_param(model,'ModelWorkspace');
    for k = 1:numel(configs)
        cfg = sprintf('cfg_%d',k);
        input = sprintf('input_%d',k);
        assignin(ws,cfg,configs{k});
        assignin(ws,input,recorded{k});
        from = sprintf('%s/Input_%d',model,k);
        split = sprintf('%s/Split_%d',model,k);
        ctrl = sprintf('%s/Control_%d',model,k);
        add_block('simulink/Sources/From Workspace',from,'VariableName',input, ...
            'SampleTime',sprintf('%.17g',dt),'Interpolate','off', ...
            'OutputAfterFinalValue','Holding final value');
        add_block('simulink/Signal Routing/Demux',split,'Outputs','3');
        if compiled
            add_block('simulink/User-Defined Functions/S-Function',ctrl, ...
                'FunctionName','r062_plant_control_fast','Parameters',cfg);
        else
            add_block('simulink/User-Defined Functions/Level-2 MATLAB S-Function',ctrl, ...
                'FunctionName','r062_plant_control','Parameters',cfg);
        end
        source = get_param(from,'PortHandles');
        branches = get_param(split,'PortHandles');
        controller = get_param(ctrl,'PortHandles');
        add_line(model,source.Outport,branches.Inport);
        for q = 1:3
            add_line(model,branches.Outport(q),controller.Inport(q));
        end
        variables = {sprintf('pm_%d',k),sprintf('vf_%d',k)};
        for q = 1:2
            sink = [model '/' variables{q}];
            add_block('simulink/Sinks/To Workspace',sink,'VariableName',variables{q}, ...
                'SaveFormat','Timeseries');
            h = get_param(sink,'PortHandles');
            add_line(model,controller.Outport(q),h.Inport);
        end
    end
end

function x = state_history(result,model,k,clock)
    data = result.get('xout');
    block = sprintf('%s/Control_%d',model,k);
    for j = 1:data.numElements
        entry = data.getElement(j);
        if strcmp(entry.BlockPath.getBlock(1),block)
            assert(size(entry.Values.Data,2)==9,'Expected nine discrete plant states.');
            assert_clock(entry.Values.Time,clock);
            x = entry.Values.Data;
            return
        end
    end
    error('No stored state history for %s.',block);
end

function err = output_error(a,b,name,clock)
    x = a.get(name);
    y = b.get(name);
    assert_clock(x.Time,clock);
    assert_clock(y.Time,clock);
    err = max(abs(x.Data-y.Data),[],'all');
end

function assert_clock(actual,expected)
    assert(numel(actual)==numel(expected) && max(abs(actual(:)-expected))<1e-13, ...
        'The comparator and native fixed-step clock diverged.');
end
