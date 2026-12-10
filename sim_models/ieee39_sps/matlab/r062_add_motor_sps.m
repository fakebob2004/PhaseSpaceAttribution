function ledger = r062_add_motor_sps(model, bus, point, tr, motor_cfg, f_hz, dt, phase_ref_deg, lv_terminal, pos)
% Build composite squirrel-cage induction motor (SPS Asynchronous Machine SI Units)
% + power-balanced residual static RLC branch at a 25 kV LV load port.
arguments
    model char
    bus (1,1) double
    point struct
    tr struct
    motor_cfg struct
    f_hz (1,1) double
    dt (1,1) double
    phase_ref_deg (1,1) double
    lv_terminal (1,3) double
    pos (1,4) double
end

gamma = 0.50;
if isfield(motor_cfg,'gamma') && ~isempty(motor_cfg.gamma)
    gamma = double(motor_cfg.gamma);
end
assert(gamma >= 0.25 && gamma <= 0.60, 'Motor gamma outside [0.25, 0.60]: %g', gamma);

h_s = 0.50;
if isfield(motor_cfg,'H_s') && ~isempty(motor_cfg.H_s)
    h_s = double(motor_cfg.H_s);
end
assert(h_s >= 0.35 && h_s <= 1.50, 'Motor inertia outside [0.35, 1.50] s: %g', h_s);

torque_mode = 'quadratic';
if isfield(motor_cfg,'torque_mode') && ~isempty(motor_cfg.torque_mode)
    torque_mode = char(motor_cfg.torque_mode);
end
assert(ismember(torque_mode, {'quadratic','pure_quadratic','constant'}), 'Unknown torque_mode: %s', torque_mode);

uv_enabled = false;
uv_pickup_pu = 0.70;
uv_delay_s = 0.15;
if isfield(motor_cfg,'uv_shed') && ~isempty(motor_cfg.uv_shed)
    uv = motor_cfg.uv_shed;
    if isfield(uv,'enabled'), uv_enabled = logical(uv.enabled); end
    if isfield(uv,'v_pickup_pu'), uv_pickup_pu = double(uv.v_pickup_pu); end
    if isfield(uv,'delay_s'), uv_delay_s = double(uv.delay_s); end
end

% Exact DEFAULT_MOTOR_PARAMS matching sim/pscad/tb736_motor_load.py
r1 = 0.013; xa = 0.067; xmd = 3.80; r2 = 0.014; xkd1 = 0.095; loading_factor = 0.85;

p_load_mw = double(point.p_mw);
q_load_mvar = double(point.q_mvar);
p_m_target = gamma * p_load_mw;
s_base_mva = p_m_target / loading_factor;

% Solve exact steady-state operating slip s0 at V_pu = 1.0 on motor own Vbase
lo = 1e-6; hi = 0.12;
for iter = 1:70
    mid = 0.5 * (lo + hi);
    [pm_mid, ~] = motor_pq_pu(mid, r1, xa, xmd, r2, xkd1);
    if pm_mid < loading_factor
        lo = mid;
    else
        hi = mid;
    end
end
s0 = 0.5 * (lo + hi);
[p_pu, q_pu] = motor_pq_pu(s0, r1, xa, xmd, r2, xkd1);
p_m_mw = s_base_mva * p_pu;
q_m_mvar = s_base_mva * q_pu;

p_static_mw = p_load_mw - p_m_mw;
q_static_mvar = q_load_mvar - q_m_mvar;
assert(p_static_mw > 1e-3, 'Residual static active load too small at B%d: %g MW', bus, p_static_mw);

v_base_ll = double(point.v_pu) * double(tr.kv2) * 1e3;
s_base_va = s_base_mva * 1e6;
w0 = 2 * pi * f_hz;
z_b = (v_base_ll^2) / s_base_va;
l_b = z_b / w0;
p_pairs = 2;
omega_sync_mech = w0 / p_pairs;
j_kgm2 = 2.0 * h_s * s_base_va / (omega_sync_mech^2);

% Exact steady-state stator current phasor & air-gap electromagnetic torque
z1 = complex(r1, xa);
zm = complex(0, xmd);
z2 = complex(r2 / s0, xkd1);
z_in = z1 + (zm * z2) / (zm + z2);
i1_pu = 1.0 / z_in;
i2_pu = i1_pu * (zm / (zm + z2));
p_gap_pu = (abs(i2_pu)^2) * (r2 / s0);
tm0_nm = p_gap_pu * s_base_va / omega_sync_mech;

v_angle_sps_deg = double(point.angle_deg) + phase_ref_deg;
i_pk_base = (s_base_va / (sqrt(3) * v_base_ll)) * sqrt(2);
ias_pk = abs(i1_pu) * i_pk_base;
phi_i_deg = v_angle_sps_deg + rad2deg(angle(i1_pu));

% 1) Residual power-balanced static RLC shunt at lv_terminal
shunt_name = sprintf('%s/Load_%d_StaticResidual', model, bus);
add_block(r062_entry('spsThreePhaseParallelRLCLoadLib'), shunt_name, ...
    'Position', pos, 'Configuration', 'Y (grounded)', ...
    'NominalVoltage', n(v_base_ll), 'NominalFrequency', n(f_hz), ...
    'LoadType', 'constant Z', ...
    'ActivePower', n(p_static_mw * 1e6), ...
    'InductivePower', n(max(q_static_mvar, 0) * 1e6), ...
    'CapacitivePower', n(max(-q_static_mvar, 0) * 1e6));
sh_h = get_param(shunt_name, 'PortHandles');
r062_wire(model, lv_terminal, sh_h.LConn);

% 2) Terminal V-I meter for motor branch (and optional UV contactor breaker)
vi_name = sprintf('%s/MotorVI_%d', model, bus);
add_block(r062_entry('spsThreePhaseVIMeasurementLib'), vi_name, ...
    'Position', pos + [90 0 90 0], ...
    'VoltageMeasurement', 'phase-to-ground', 'CurrentMeasurement', 'yes', ...
    'Vpu', 'off', 'Ipu', 'off');
vi_h = get_param(vi_name, 'PortHandles');
r062_wire(model, lv_terminal, vi_h.LConn);
r062_log_signal(model, vi_h.Outport(1), sprintf('v_motor_B%d', bus), pos + [150 -40 180 -20]);
r062_log_signal(model, vi_h.Outport(2), sprintf('i_motor_B%d', bus), pos + [150 -10 180 10]);

motor_port = vi_h.RConn;
brk_in = [];
if uv_enabled
    brk_name = sprintf('%s/MotorBreaker_%d', model, bus);
    add_block(r062_entry('spsThreePhaseBreakerLib'), brk_name, ...
        'Position', pos + [170 20 170 20], 'InitialState', 'closed', ...
        'SwitchA', 'on', 'SwitchB', 'on', 'SwitchC', 'on', 'External', 'on', ...
        'BreakerResistance', '1e-4', 'SnubberResistance', '1e8', 'SnubberCapacitance', 'inf');
    bh = get_param(brk_name, 'PortHandles');
    r062_wire(model, motor_port, bh.LConn);
    motor_port = bh.RConn;
    brk_in = bh.Inport;
    % Tiny numerical ground ref on isolated motor side after contactor opens
    r062_reference(model, motor_port, v_base_ll^2 / max(1, s_base_mva), ...
        sprintf('Ref_Motor_%d', bus), pos + [220 90 220 90]);
end

% 3) Native SPS Asynchronous Machine SI Units (Squirrel-cage)
am_name = sprintf('%s/Motor_%d', model, bus);
ic_vec = [s0, 0, ias_pk, ias_pk, ias_pk, phi_i_deg, phi_i_deg - 120, phi_i_deg + 120];
add_block(r062_entry('spsAsynchronousMachineSIUnitsLib'), am_name, ...
    'Position', pos + [280 0 280 0], ...
    'RotorType', 'Squirrel-cage', 'PresetModel', 'No', ...
    'MechanicalLoad', 'Torque Tm', 'ShowDetailedParameters', 'on', ...
    'ReferenceFrame', 'Synchronous', 'MeasurementBus', 'off', ...
    'NominalParameters', n([s_base_va, v_base_ll, f_hz]), ...
    'Stator', n([r1 * z_b, xa * l_b]), ...
    'Rotor', n([r2 * z_b, xkd1 * l_b]), ...
    'Lm', n(xmd * l_b), ...
    'Mechanical', n([j_kgm2, 0, p_pairs]), ...
    'InitialConditions', n(ic_vec), ...
    'SimulateSaturation', 'off', ...
    'IterativeDiscreteModel', 'Trapezoidal robust');
am_h = get_param(am_name, 'PortHandles');
r062_wire(model, motor_port, am_h.LConn);

% 4) Bus Selector for Mechanical.Rotor speed (wm) -> scale to pu & feed motor controller
sel_name = sprintf('%s/MotorMeasure_%d', model, bus);
add_block('simulink/Signal Routing/Bus Selector', sel_name, ...
    'Position', pos + [370 -40 375 -10]);
sh_sel = get_param(sel_name, 'PortHandles');
add_line(model, am_h.Outport, sh_sel.Inport, 'autorouting', 'off');
set_param(sel_name, 'OutputSignals', 'Mechanical.Rotor speed (wm)');
sh_sel = get_param(sel_name, 'PortHandles');

gain_name = sprintf('%s/MotorSpeedPU_%d', model, bus);
add_block('simulink/Math Operations/Gain', gain_name, ...
    'Gain', n(1.0 / omega_sync_mech), 'Position', pos + [420 -40 450 -10]);
gh = get_param(gain_name, 'PortHandles');
add_line(model, sh_sel.Outport(1), gh.Inport, 'autorouting', 'off');
r062_log_signal(model, gh.Outport(1), sprintf('motor_speed_%d', bus), pos + [490 -40 520 -20]);

% 5) Discrete Level-2 S-Function Controller (quadratic/constant Tm + UV contactor)
v_pk_base = v_base_ll * sqrt(2/3);
cfg = struct( ...
    'dt', dt, ...
    'tm0_nm', tm0_nm, ...
    'omega_sync_mech', omega_sync_mech, ...
    'omega0_pu', 1.0 - s0, ...
    'torque_mode', torque_mode, ...
    'v_pk_base', v_pk_base, ...
    'uv_enabled', uv_enabled, ...
    'uv_pickup_pu', uv_pickup_pu, ...
    'uv_delay_s', uv_delay_s);
key = sprintf('R062Motor%d', bus);
assignin(get_param(model,'ModelWorkspace'), key, cfg);

mc_name = sprintf('%s/MotorControl_%d', model, bus);
add_block('simulink/User-Defined Functions/Level-2 MATLAB S-Function', mc_name, ...
    'FunctionName', 'r062_motor_control', 'Parameters', key, ...
    'Position', pos + [220 -80 280 -30]);
mch = get_param(mc_name, 'PortHandles');
add_line(model, sh_sel.Outport(1), mch.Inport(1), 'autorouting', 'off');
add_line(model, vi_h.Outport(1), mch.Inport(2), 'autorouting', 'off');
add_line(model, mch.Outport(1), am_h.Inport(1), 'autorouting', 'off');
if uv_enabled
    add_line(model, mch.Outport(2), brk_in, 'autorouting', 'off');
end

ledger = struct('bus', bus, 'gamma', gamma, 'H_s', h_s, 'torque_mode', torque_mode, ...
    's_base_mva', s_base_mva, 'v_base_kv', v_base_ll / 1e3, 'slip0', s0, 'omega0_pu', 1.0 - s0, ...
    'p_motor_mw', p_m_mw, 'q_motor_mvar', q_m_mvar, ...
    'p_static_mw', p_static_mw, 'q_static_mvar', q_static_mvar, ...
    'tm0_nm', tm0_nm, 'uv_enabled', uv_enabled);
end

function [p_pu, q_pu] = motor_pq_pu(slip, r1, xa, xmd, r2, xkd1)
z1 = complex(r1, xa);
zm = complex(0, xmd);
z2 = complex(r2 / slip, xkd1);
z_in = z1 + (zm * z2) / (zm + z2);
s_pu = conj(1.0 / z_in);
p_pu = real(s_pu);
q_pu = imag(s_pu);
end

function t = n(v)
t = mat2str(v, 17);
end
