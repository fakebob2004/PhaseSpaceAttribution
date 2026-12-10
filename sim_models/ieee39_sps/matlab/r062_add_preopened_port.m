function terminals = r062_add_preopened_port(model, bus, remote, position, dt)
% Native VI at the bus-side face of a line already removed from service.
% Three ideal zero-current branches give an open termination with no admittance.
tag = sprintf('B%d_to_B%d',bus,remote);
load = zeros(1,3);
current_source = r062_entry('spsACCurrentSourceLib');
ground = r062_entry('spsGroundLib');
for phase = 1:3
    loc = position + (phase-1)*[0 45 0 45];
    src = sprintf('%s/OpenLineTermination_%s_%d',model,tag,phase);
    add_block(current_source,src,'Position',loc,'Amplitude','0','Frequency','60', ...
        'SampleTime',num2str(dt,17));
    src_ports = get_param(src,'PortHandles');
    gnd = sprintf('%s/OpenLineGround_%s_%d',model,tag,phase);
    add_block(ground,gnd,'Position',loc+[35 0 35 0]);
    gnd_ports = get_param(gnd,'PortHandles');
    r062_wire(model,src_ports.RConn,gnd_ports.LConn);
    load(phase) = src_ports.LConn;
end
terminals = add_t0_port_meter(model,load,tag,position+[-80 0 -80 0]);
end
