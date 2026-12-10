function r062_add_machine(model,g,state,pss,lib,terminal,f,dt,pos)
name = sprintf('%s/Machine_%d',model,g.bus);
sub = r062_ecf_machine(g.bus);
add_block(lib,name,'Position',pos,'MechanicalLoad','Mechanical power Pm', ...
    'MeasurementBus','off','NominalParameters',n([g.mva*1e6 g.kv*1e3 f]), ...
    'StatorResistance',n(g.ra_pu),'Mechanical',n([sub(5) 0 1]), ...
    'SetSaturation','off','BusType','PV','Pref',n(state.p_mw*1e6), ...
    'dAxisTimeConstants','Open-circuit','IterativeDiscreteModel','Trapezoidal robust');
% Working-group EMTP _SM records set one q-axis damper on every
% machine; the round-rotor SPS option would add a second q-axis circuit.
set_param(name,'RotorType','Salient-pole', ...
    'Reactances2',n([g.xd_pu g.xdp_pu sub(1) g.xq_pu sub(2) g.x1_pu]), ...
    'TimeConstants1',n([g.tdp0_s sub(3) sub(4)]));
% Same phase and rotor convention as add_t0_sps_machine.
v = state.v_pu*exp(1i*deg2rad(state.angle_deg));
s = complex(state.p_mw,state.q_mvar)/g.mva;
i = conj(s/v);
eq = v+complex(g.ra_pu,g.xq_pu)*i;
d = angle(eq);
id = -imag(i*exp(-1i*d));
vf0 = abs(eq)+(g.xd_pu-g.xq_pu)*id;
pm0 = real(s)+g.ra_pu*abs(i)^2;
set_param(name,'InitialConditions',n([0 rad2deg(d)-90 repmat(abs(i),1,3) ...
    rad2deg(angle(i))+[0 -120 120] vf0]));
machine = get_param(name,'PortHandles');
% SPS ground reference for delta-isolated machine terminals. The balanced
% loss is 1e-6 pu at nominal voltage on each machine base.
reference = sprintf('%s/Reference_G%d',model,g.bus);
add_block(r062_entry('spsThreePhaseParallelRLCLoadLib'),reference,'Position',pos+[0 80 0 80], ...
    'NominalVoltage',n(g.kv*1e3),'NominalFrequency',n(f),'LoadType','constant Z', ...
    'ActivePower',n(g.mva),'InductivePower','0','CapacitivePower','0');
ref = get_param(reference,'PortHandles');
r062_wire(model,terminal,ref.LConn);
if g.bus==30
    metered = add_t0_port_meter(model,terminal,'G30',pos+[110 130 110 130]);
    r062_wire(model,machine.RConn,metered);
else
    r062_wire(model,machine.RConn,terminal);
end

selector = sprintf('%s/Measure_%d',model,g.bus);
add_block('simulink/Signal Routing/Bus Selector',selector,'Position',pos+[90 -65 70 -15]);
h = get_param(selector,'PortHandles');
r062_wire(model,machine.Outport,h.Inport);
labels = get_param(selector,'InputSignals');
channels = {channel(labels,'Mechanical','Rotor speed','wm'), ...
    channel(labels,'dq0 components','Stator voltage','vd'), ...
    channel(labels,'dq0 components','Stator voltage','vq')};
set_param(selector,'OutputSignals',strjoin(channels,','));
h = get_param(selector,'PortHandles');
r062_log_signal(model,h.Outport(1),sprintf('speed_%d',g.bus),pos+[265 -75 280 -75]);

cfg = struct('dt',dt,'ka',200,'pm0',pm0,'vf0',vf0,'vth',abs(v), ...
    'ks',pss.ks,'t1',pss.t1_s,'t2',pss.t2_s,'t3',pss.t3_s,'t4',pss.t4_s);
key = sprintf('R062Plant%d',g.bus);
assignin(get_param(model,'ModelWorkspace'),key,cfg);
controller = sprintf('%s/PlantControl_%d',model,g.bus);
fast = 'r062_plant_control_fast';
[~,~,backend_extension] = fileparts(which(fast));
if exist(fast,'file')==3 && strcmp(backend_extension,['.' mexext])
    add_block('simulink/User-Defined Functions/S-Function',controller, ...
        'FunctionName',fast,'Parameters',key,'Position',pos+[150 -70 175 -20]);
else
    add_block('simulink/User-Defined Functions/Level-2 MATLAB S-Function',controller, ...
        'FunctionName','r062_plant_control','Parameters',key,'Position',pos+[150 -70 175 -20]);
end
c = get_param(controller,'PortHandles');
r062_wire(model,h.Outport(1:3),c.Inport);
r062_wire(model,c.Outport,machine.Inport);
end

function name = channel(labels,group,prefix,token)
for k = 1:numel(labels)
    root = labels{k};
    if iscell(root) && strcmp(root{1},group)
        items = string(root{2});
        index = startsWith(items,prefix) & contains(items,[' ' token ' ']);
        if nnz(index)==1
            name = [group '.' char(items(index))];
            return;
        end
    end
end
error('Unresolved measurement %s / %s %s. Channels: %s',group,prefix,token,jsonencode(labels));
end

function t = n(v)
t = mat2str(v,17);
end
