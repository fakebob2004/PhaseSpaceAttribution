function ends = r062_add_corridor(model,spec,line,libs,pos)
% Build a CP line and log terminal currents positive from the bus into the line.
u = line.from_bus; v = line.to_bus;
target = isfield(spec,'corridor') && isequal(sort(spec.corridor(:))',sort([u v]));
tag = sprintf('B%d_B%d',u,v);
fault = target && isfield(spec,'fault_type') && ~isempty(spec.fault_type);
if fault
    x = spec.fraction;
    if spec.corridor(1) ~= u, x = 1-x; end
    assert(x>0 && x<1);
    a = segment('U',x,0);
    b = segment('V',1-x,160);
    wire(a.RConn,b.LConn);
    tap_fault(a.RConn);
    ends = {a.LConn,b.RConn};
else
    full = segment('Full',1,0);
    ends = {full.LConn,full.RConn};
end
ports = [u v; v u];
for side = 1:2
    pair = ports(side,:);
    port_tag = sprintf('B%d_to_B%d',pair);
    loc = pos + (side*2-3)*[170 0 170 0];
    breaker = target && isfield(spec,'terminal_switches') && ~isempty(spec.terminal_switches);
    if breaker
        cmd = spec.terminal_switches([spec.terminal_switches.bus] == pair(1));
        assert(isscalar(cmd),'Missing terminal schedule at %s',port_tag);
        block = [model '/CB_' port_tag];
        add_block(r062_entry('spsThreePhaseBreakerLib'),block,'Position',loc, ...
            'InitialState',cmd.initial_state,'SwitchA',toggle(cmd.phases(1)), ...
            'SwitchB',toggle(cmd.phases(2)),'SwitchC',toggle(cmd.phases(3)), ...
            'SwitchTimes',mat2str(cmd.times_s(:)',17),'External','off', ...
            'BreakerResistance','1e-4','SnubberResistance','1e8','SnubberCapacitance','inf');
        h = get_param(block,'PortHandles');
        wire(h.RConn,ends{side});
        add_t0_breaker_voltage(model,h.LConn,h.RConn,port_tag,loc+[0 40 0 40]);
        ends{side} = h.LConn;
    end
    watched = isfield(spec,'monitored_ports') && ismember(pair,spec.monitored_ports,'rows');
    if breaker || watched
        ends{side} = add_t0_port_meter(model,ends{side},port_tag,loc+[0 220 0 220]);
    end
end

    function p = segment(suffix,fraction,dx)
        name = [model '/CP_' tag '_' suffix];
        omega = 2*pi*60;
        add_block(libs.cp,name,'Position',pos+[dx 0 dx 0],'Phases','3','Frequency','60', ...
            'Length',num2str(fraction*line.length_km,17), ...
            'Resistance',mat2str([line.r1 line.r0],17), ...
            'Inductance',mat2str([line.x1 line.x0]/omega,17), ...
            'Capacitance',mat2str([line.b1 line.b0]*1e-6/omega,17));
        p = get_param(name,'PortHandles');
    end
    function wire(x,y)
        assert(numel(x)==3 && numel(y)==3);
        for ph = 1:3, add_line(model,x(ph),y(ph),'autorouting','off'); end
    end
    function tap_fault(node)
        kind = char(spec.fault_type);
        grounded = contains(kind,'G');
        leg = spec.ohms;
        earth = 1e-6;
        if grounded
            leg = 1e-4;
            earth = spec.ohms-leg;
        elseif strcmp(kind,'BC') || strcmp(kind,'AB')
            leg = spec.ohms/2;
        end
        assert(leg>0 && earth>0);
        name = [model '/FaultCurrent_' tag];
        loc = pos + [70 280 70 280];
        add_block(r062_entry('spsThreePhaseVIMeasurementLib'),name,'Position',loc, ...
            'VoltageMeasurement','phase-to-ground','CurrentMeasurement','yes','Vpu','off','Ipu','off');
        meter = get_param(name,'PortHandles');
        wire(node,meter.LConn);
        name = [model '/Fault_' tag];
        add_block(r062_entry('spsThreePhaseFaultLib'),name,'Position',loc+[150 20 150 20], ...
            'InitialStates','0','FaultA',toggle(contains(kind,'A')),'FaultB',toggle(contains(kind,'B')), ...
            'FaultC',toggle(contains(kind,'C')),'GroundFault',toggle(grounded), ...
            'SwitchTimes',mat2str(spec.fault_times_s(:)',17),'External','off', ...
            'FaultResistance',num2str(leg,17),'GroundResistance',num2str(earth,17), ...
            'SnubberResistance','1e8','SnubberCapacitance','inf');
        h = get_param(name,'PortHandles'); wire(meter.RConn,h.LConn);
        for n = 1:2
            variables = {'fault_voltage_abc','fault_current_abc'};
            name = [model '/Log_' variables{n}];
            add_block('simulink/Sinks/To Workspace',name,'Position',loc+[120 60*n 120 60*n], ...
                'VariableName',variables{n},'SaveFormat','Timeseries','MaxDataPoints','inf');
            h = get_param(name,'PortHandles');
            add_line(model,meter.Outport(n),h.Inport,'autorouting','off');
        end
    end
end

function v = toggle(flag)
if flag, v='on'; else, v='off'; end
end
