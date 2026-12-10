function r062_record_splice_restart(parameter_file, ac_file, spec_file, destination)
% Save the 0.4 s settling point, then record exactly 1.0 s of native continuation.
p = jsondecode(fileread(parameter_file));
ac = jsondecode(fileread(ac_file));
spec = jsondecode(fileread(spec_file));
[model,~] = r062_build_sps(p,ac,spec);
cleanup = onCleanup(@() close_system(model,0));
prepare = Simulink.SimulationInput(model);
prepare = setModelParameter(prepare,'StopTime','0.4','SaveFinalState','on', ...
    'SaveOperatingPoint','on','FinalStateName','r062Snapshot');
warm = sim(prepare);
snap = warm.r062Snapshot;
fprintf('Saved %s at %.17g s\n',class(snap),snap.snapshotTime);
restore = Simulink.SimulationInput(model);
restore = setModelParameter(restore,'StopTime','1.4','SaveFinalState','off','SaveOperatingPoint','off');
restore = setInitialState(restore,snap);
simout = sim(restore);
ports = spec.monitored_ports;
nports = size(ports,1);
first = simout.get(sprintf('v_port_B%d_to_B%d',ports(1,:)));
absolute_t = first.Time(:);
fprintf('Resumed raw clock first %.17g, last %.17g, count %d\n',absolute_t(1),absolute_t(end),numel(absolute_t));
time_s = absolute_t-.4;
assert(abs(time_s(1))<1e-10 && abs(time_s(end)-1)<1e-10 && nnz(abs(diff(time_s)-spec.dt)>1e-10)==0);
assert(numel(time_s)==50001);
vi = zeros(numel(time_s),nports,6,'single');
for k = 1:nports
    tag = sprintf('B%d_to_B%d',ports(k,:));
    vi(:,k,1:3) = read(['v_port_' tag],3);
    vi(:,k,4:6) = read(['i_port_' tag],3);
end
signals = struct('time_s',time_s,'ports',ports,'vi',vi);
if isfield(spec,'fault_type') && ~isempty(spec.fault_type)
    signals.i_fault = read('fault_current_abc',3);
    signals.v_fault = read('fault_voltage_abc',3);
end
if isfield(spec,'terminal_switches') && ~isempty(spec.terminal_switches)
    signals.v_contact = zeros(numel(time_s),2,3);
    for k = 1:2
        bus = spec.terminal_switches(k).bus;
        remote = spec.corridor(spec.corridor~=bus);
        tag = sprintf('B%d_to_B%d',bus,remote);
        signals.v_contact(:,k,:) = read_contact(tag);
    end
end
if isfield(spec,'device_switches') && ~isempty(spec.device_switches)
    devices = spec.device_switches;
    signals.i_device = zeros(numel(time_s),numel(devices),3);
    signals.v_device_contact = signals.i_device;
    for k = 1:numel(devices)
        tag = sprintf('%s_B%d',devices(k).kind,devices(k).bus);
        signals.i_device(:,k,:) = read(['i_port_' tag],3);
        signals.v_device_contact(:,k,:) = read_contact(tag);
    end
    if numel(devices)==1
        signals.i_device = squeeze(signals.i_device);
        signals.v_device_contact = squeeze(signals.v_device_contact);
    end
end
signals.native_dt_s = spec.dt;
signals.case_id = spec.case_id;
signals.matlab_release = version('-release');
parent = fileparts(destination);
if ~isfolder(parent), mkdir(parent); end
pending = [tempname(parent) '.mat'];
save(pending,'-struct','signals','-v7');
[ok,msg] = movefile(pending,destination,'f'); assert(ok,msg);

    function y = read(name,ncols)
        sig = simout.get(name);
        assert(isequal(sig.Time(:),absolute_t),'Inconsistent native clock at %s',name);
        y = squeeze(sig.Data);
        assert(isequal(size(y),[numel(time_s) ncols]) && all(isfinite(y),'all'), ...
            'Invalid primary signal at %s',name);
    end
    function vv = read_contact(tag)
        vv = zeros(numel(time_s),3);
        for ph = 1:3
            vv(:,ph) = read(sprintf('v_break_%s_%d',tag,ph),1);
        end
    end
end
