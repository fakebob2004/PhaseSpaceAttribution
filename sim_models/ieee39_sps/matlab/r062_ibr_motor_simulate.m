function [model,out,origin,cleanup] = r062_ibr_motor_simulate(p,ac,spec,destination)
% Preserve the same compiled SPS network over the motor window.
origin = spec.warm_s;
physical = spec;
physical.stop_s = spec.stop_s + origin;
if isfield(spec,'inspection_buses')
    physical.inspection_buses = spec.inspection_buses(:)';
end
if isfield(spec,'fault_times_s')
    physical.fault_times_s = spec.fault_times_s + origin;
end
for name = {'terminal_switches','device_switches'}
    field = name{1};
    if isfield(spec,field)
        for k = 1:numel(spec.(field))
            physical.(field)(k).times_s = spec.(field)(k).times_s + origin;
        end
    end
end
Simulink.fileGenControl('set','CacheFolder',fullfile(pwd,'cache'), ...
    'CodeGenFolder',fullfile(pwd,'codegen'),'createDir',true);
[model,~] = r062_build_sps_ext(p,ac,physical);
cleanup = onCleanup(@close_model);
if origin == 0
    out = {sim(model)};
    return
end
assert(abs(origin-.10)<1e-9 && abs(spec.stop_s-1.20)<1e-9, 'Unexpected motor acquisition window.');
set_param(model,'FastRestart','on','SaveFinalState','on','SaveOperatingPoint','on');
prepare = Simulink.SimulationInput(model);
initial = sim(prepare.setModelParameter('StopTime','0.10'));
op = initial.xFinal;
clear initial
ends = origin + [.40 .80 spec.stop_s];
out = cell(1,numel(ends));
ports = spec.monitored_ports;
clock_name = sprintf('v_port_B%d_to_B%d',ports(1,:));
start_s = origin;
for k = 1:numel(ends)
    assert(isa(op,'Simulink.op.ModelOperatingPoint') && abs(op.snapshotTime-start_s)<1e-10);
    input = Simulink.SimulationInput(model);
    input = input.setInitialState(op);
    out{k} = sim(input.setModelParameter('StopTime',num2str(ends(k),17)));
    clock = out{k}.get(clock_name).Time;
    assert(abs(clock(1)-start_s)<1e-10 && abs(clock(end)-ends(k))<1e-10, ...
        'Operating-point stage did not capture the expected native clock.');
    op = out{k}.xFinal;
    start_s = ends(k);
    if k < numel(ends)
        checkpoint = [destination '.progress.json'];
        pending = [checkpoint '.tmp'];
        f = fopen(pending,'w');
        assert(f>=0,'Unable to publish SPS stage status.');
        fprintf(f,'%s',jsonencode(struct('case_id',spec.case_id,'stage',k,'snapshot_time_s',start_s)));
        assert(fclose(f)==0);
        [ok,msg] = movefile(pending,checkpoint,'f'); assert(ok,msg);
    end
    fprintf('%s captured through %.6f s (model clock)\n',spec.case_id,start_s);
end

    function close_model()
        if strcmp(get_param(model,'FastRestart'),'on'), set_param(model,'FastRestart','off'); end
        close_system(model,0);
    end
end
