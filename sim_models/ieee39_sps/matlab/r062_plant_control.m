function r062_plant_control(block)
% Discrete ST1A, PSS1A and IEEEG1, initialized from SPS steady-state values.
setup(block);
end

function setup(block)
block.NumDialogPrms = 1;
block.NumInputPorts = 3;
block.NumOutputPorts = 2;
for k = 1:3
    block.InputPort(k).Dimensions = 1;
    block.InputPort(k).DirectFeedthrough = false;
end
for k = 1:2
    block.OutputPort(k).Dimensions = 1;
end
cfg = block.DialogPrm(1).Data;
block.SampleTimes = [cfg.dt 0];
block.SimStateCompliance = 'DefaultSimState';
block.RegBlockMethod('PostPropagationSetup',@storage);
block.RegBlockMethod('InitializeConditions',@initialize);
block.RegBlockMethod('Outputs',@outputs);
block.RegBlockMethod('Update',@update);
end

function storage(block)
block.NumDworks = 1;
block.Dwork(1).Name = 'state';
block.Dwork(1).Dimensions = 9;
block.Dwork(1).DatatypeID = 0;
block.Dwork(1).Complexity = 'Real';
block.Dwork(1).UsedAsDiscState = true;
end

function initialize(block)
c = block.DialogPrm(1).Data;
block.Dwork(1).Data = [0;0;0;c.vf0/c.ka;c.vf0;c.pm0;c.pm0;c.pm0;c.pm0];
end

function outputs(block)
x = block.Dwork(1).Data;
block.OutputPort(1).Data = x(7:9)'*[.2;.4;.4];
block.OutputPort(2).Data = x(5);
end

function update(block)
c = block.DialogPrm(1).Data;
x = block.Dwork(1).Data;
domega = block.InputPort(1).Data - 1;
v = hypot(block.InputPort(2).Data,block.InputPort(3).Data);

% Washout h(s) = s*T5/(1+s*T5), followed by the two PSS lead-lags.
w = c.ks*(domega-x(1));
p1 = x(2) + c.t1/c.t2*(w-x(2));
p2 = x(3) + c.t3/c.t4*(p1-x(3));
pss = min(max(p2,-.2),.2);

% ST1A table has KC=KF=0. The bridge ceiling follows terminal voltage.
e = min(max(c.vth + c.vf0/c.ka - v + pss,-.1),.1);
lead = x(4) + .1*(e-x(4));
vf = min(max(c.ka*lead,-5*v),5*v);

% IEEEG1 speed droop, valve position/rate limits, three active turbine stages.
valve_rate = min(max((c.pm0-20*domega-x(6))/.075,-1),.6786);
x(1:5) = x(1:5) + c.dt*[(domega-x(1))/10; (w-x(2))/c.t2; ...
    (p1-x(3))/c.t4; (e-x(4))/10; (vf-x(5))/.015];
x(7:9) = x(7:9) + c.dt*[(x(6)-x(7))/.3; ...
    (x(7)-x(8))/10; (x(8)-x(9))/.6];
x(6) = min(max(x(6)+c.dt*valve_rate,0),.9);
block.Dwork(1).Data = x;
end
