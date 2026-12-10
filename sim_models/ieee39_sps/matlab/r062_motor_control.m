function r062_motor_control(block)
% Discrete Level-2 MATLAB S-Function for composite induction motor mechanical
% load torque (quadratic/constant) and optional UV contactor trip.
%
% Inputs:
%   port 1 [1]: omega_mech (rad/s)
%   port 2 [3]: V_abc (SI V phase-to-ground at LV motor terminal)
% Outputs:
%   port 1 [1]: Tm (N*m, positive resisting load torque for motoring)
%   port 2 [1]: breaker_cmd (1 = closed, 0 = opened by UV contactor shed)
setup(block);
end

function setup(block)
block.NumDialogPrms = 1;
block.NumInputPorts = 2;
block.NumOutputPorts = 2;

block.InputPort(1).Dimensions = 1;
block.InputPort(1).DatatypeID = 0;
block.InputPort(1).Complexity = 'Real';
block.InputPort(1).DirectFeedthrough = false;

block.InputPort(2).Dimensions = 3;
block.InputPort(2).DatatypeID = 0;
block.InputPort(2).Complexity = 'Real';
block.InputPort(2).DirectFeedthrough = false;

for k = 1:2
    block.OutputPort(k).Dimensions = 1;
    block.OutputPort(k).DatatypeID = 0;
    block.OutputPort(k).Complexity = 'Real';
end

cfg = block.DialogPrm(1).Data;
block.SampleTimes = [cfg.dt 0];
block.SimStateCompliance = 'DefaultSimState';
block.RegBlockMethod('PostPropagationSetup', @storage);
block.RegBlockMethod('InitializeConditions', @initialize);
block.RegBlockMethod('Outputs', @outputs);
block.RegBlockMethod('Update', @update);
end

function storage(block)
block.NumDworks = 1;
block.Dwork(1).Name = 'state';
block.Dwork(1).Dimensions = 5;
block.Dwork(1).DatatypeID = 0;
block.Dwork(1).Complexity = 'Real';
block.Dwork(1).UsedAsDiscState = true;
end

function initialize(block)
c = block.DialogPrm(1).Data;
% state = [Tm_nm, breaker_cmd, v_filt_pu, uv_timer_s, tripped]
block.Dwork(1).Data = [c.tm0_nm; 1.0; 1.0; 0.0; 0.0];
end

function outputs(block)
x = block.Dwork(1).Data;
block.OutputPort(1).Data = x(1);
block.OutputPort(2).Data = x(2);
end

function update(block)
c = block.DialogPrm(1).Data;
x = block.Dwork(1).Data;
dt = c.dt;

omega_pu = max(0.0, block.InputPort(1).Data / c.omega_sync_mech);
ratio = omega_pu / max(c.omega0_pu, 0.1);

if strcmp(c.torque_mode, 'constant')
    tm = c.tm0_nm;
elseif strcmp(c.torque_mode, 'pure_quadratic')
    tm = c.tm0_nm * (ratio^2);
else
    % Default 'quadratic' matching PSCAD tb736_motor_load.py
    tm = c.tm0_nm * (0.2 + 0.8 * (ratio^2));
end

v_abc = block.InputPort(2).Data / c.v_pk_base;
va = (2/3) * (v_abc(1) - 0.5*v_abc(2) - 0.5*v_abc(3));
vb = (1/sqrt(3)) * (v_abc(2) - v_abc(3));
v_mag = hypot(va, vb);
v_filt = x(3) + (dt / (0.002 + dt)) * (v_mag - x(3));

uv_timer = x(4);
tripped = x(5) > 0.5;
if c.uv_enabled && ~tripped
    if v_filt < c.uv_pickup_pu
        uv_timer = uv_timer + dt;
        if uv_timer >= c.uv_delay_s
            tripped = true;
        end
    else
        uv_timer = 0.0;
    end
end

brk_cmd = 1.0;
if tripped
    brk_cmd = 0.0;
end

block.Dwork(1).Data = [tm; brk_cmd; v_filt; uv_timer; double(tripped)];
end
