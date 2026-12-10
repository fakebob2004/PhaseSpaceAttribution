function bus_ports = add_t0_port_meter(model,line_ports,tag,position)
% SPS VI current is positive from ABC (bus-facing) to abc (line-facing).
library = 'spsThreePhaseVIMeasurementLib';
load_system(library);
blocks = find_system(library,'SearchDepth',1,'Type','Block');
assert(numel(blocks)==1);
name = [model '/ReplayPort_' tag];
add_block(blocks{1},name,'Position',position, ...
    'VoltageMeasurement','phase-to-ground','CurrentMeasurement','yes', ...
    'Vpu','off','Ipu','off');
meter = get_param(name,'PortHandles');
assert(numel(meter.Outport)==2);
wire(model,meter.RConn,line_ports);
bus_ports = meter.LConn;
log_output(model,meter.Outport(1),['v_port_' tag],position+[110 -12 115 -12]);
log_output(model,meter.Outport(2),['i_port_' tag],position+[110 20 115 20]);
end

function wire(model,a,b)
assert(numel(a)==3 && numel(b)==3);
for k = 1:3
    add_line(model,a(k),b(k),'autorouting','off');
end
end

function log_output(model,source,variable,position)
name = [model '/Log_' variable];
add_block('simulink/Sinks/To Workspace',name,'Position',position, ...
    'VariableName',variable,'SaveFormat','Timeseries','MaxDataPoints','inf');
ports = get_param(name,'PortHandles');
add_line(model,source,ports.Inport,'autorouting','off');
end
