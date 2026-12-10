function outer = r062_device_contact(model,device,spec,kind,bus,pos)
% Return the network-facing terminals. The caller supplies the device side.
outer = device;
if ~isfield(spec,'device_switches') || isempty(spec.device_switches), return; end
list = spec.device_switches;
op = list(strcmp({list.kind},kind) & [list.bus] == bus);
if isempty(op), return; end
assert(isscalar(op),'Multiple schedules for the same device');
tag = sprintf('%s_B%d',kind,bus);
name = [model '/CB_' tag];
add_block(r062_entry('spsThreePhaseBreakerLib'),name,'Position',pos,'InitialState',op.initial_state, ...
    'SwitchA','on','SwitchB','on','SwitchC','on','SwitchTimes',mat2str(op.times_s(:)',17), ...
    'External','off','BreakerResistance','1e-4','SnubberResistance','1e8','SnubberCapacitance','inf');
h = get_param(name,'PortHandles');
if strcmp(kind,'generator')
    % Called at the transformer terminal; the returned face goes to the machine.
    grid = add_t0_port_meter(model,h.LConn,tag,pos+[-80 150 -80 150]);
    r062_wire(model,device,grid);
    outer = h.RConn;
else
    r062_wire(model,h.RConn,device);
    outer = add_t0_port_meter(model,h.LConn,tag,pos+[-80 150 -80 150]);
end
add_t0_breaker_voltage(model,h.LConn,h.RConn,tag,pos+[100 0 100 0]);
end
