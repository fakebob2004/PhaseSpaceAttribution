function add_t0_breaker_voltage(model,bus_side,line_side,tag,position)
% Contact voltage is positive from the bus side toward the faulted line.
library = 'spsVoltageMeasurementLib';
load_system(library);
blocks = find_system(library,'SearchDepth',1,'Type','Block');
assert(numel(blocks)==1);
for k = 1:3
    var = sprintf('v_break_%s_%d',tag,k);
    offset = [0 58*k 0 58*k];
    name = [model '/Monitor_' var];
    add_block(blocks{1},name,'Position',position+offset);
    handles = get_param(name,'PortHandles');
    add_line(model,bus_side(k),handles.LConn(1),'autorouting','off');
    add_line(model,line_side(k),handles.LConn(2),'autorouting','off');
    sink = [model '/Log_' var];
    add_block('simulink/Sinks/To Workspace',sink,'Position',position+offset+[110 0 115 0], ...
        'VariableName',var,'SaveFormat','Timeseries','MaxDataPoints','inf');
    sink_ports = get_param(sink,'PortHandles');
    add_line(model,handles.Outport,sink_ports.Inport,'autorouting','off');
end
end
