function [pcc_or_hv_ports, ibr_meta] = r062_add_ibr_sps(model, g, tr, tr_audit, state, ibr_cfg, f_hz, dt, pos, with_xfmr)
% Build a pluggable native SPS (powerlib) average-model IBR plant at gen_bus.
% Supports 'gfl_tb736' (TB 736 Type-IV FC) and 'gfm_c1' (MYVSC GFM_C1 + DVI/circular).
arguments
    model char
    g struct
    tr struct
    tr_audit struct
    state struct
    ibr_cfg struct
    f_hz (1,1) double
    dt (1,1) double
    pos (1,4) double
    with_xfmr (1,1) logical = true
end

alpha = 1.0;
if isfield(ibr_cfg,'alpha') && ~isempty(ibr_cfg.alpha)
    alpha = double(ibr_cfg.alpha);
end
assert(alpha > 0 && alpha <= 1.0, 'IBR alpha must be in (0, 1].');

mode = 'gfl_tb736';
if isfield(ibr_cfg,'mode') && ~isempty(ibr_cfg.mode)
    mode = char(ibr_cfg.mode);
end
assert(ismember(mode,{'gfl_tb736','gfm_c1'}), 'Unknown IBR mode: %s', mode);

neg_seq_mode = 'suppress';
if isfield(ibr_cfg,'neg_seq_mode') && ~isempty(ibr_cfg.neg_seq_mode)
    neg_seq_mode = char(ibr_cfg.neg_seq_mode);
end
assert(ismember(neg_seq_mode,{'suppress','inject'}), 'Unknown neg_seq_mode: %s', neg_seq_mode);

limiter_mode = 'dynamic_vi';
if isfield(ibr_cfg,'limiter_mode') && ~isempty(ibr_cfg.limiter_mode)
    limiter_mode = char(ibr_cfg.limiter_mode);
end
assert(ismember(limiter_mode,{'dynamic_vi','circular'}), 'Unknown limiter_mode: %s', limiter_mode);

s_base_va = alpha * g.mva * 1e6;
v_lv_ll_v = g.kv * 1e3;
w0 = 2 * pi * f_hz;
z_base = (v_lv_ll_v^2) / s_base_va;
l_base = z_base / w0;
c_base = 1.0 / (w0 * z_base);

% Standard LCL filter parameters (pu on IBR MVA, 20 kV, 60 Hz)
rf_pu = 0.005; lf_pu = 0.08;
cf_pu = 0.03;  rd_pu = 1.00;
rg_pu = 0.002; lg_pu = 0.03;

rf_ohm = rf_pu * z_base; lf_h = lf_pu * l_base;
cf_f   = cf_pu * c_base; rd_ohm = rd_pu * z_base;
rg_ohm = rg_pu * z_base; lg_h = lg_pu * l_base;

tag = sprintf('IBR_%d', g.bus);

% 1) Exact steady-state phasors at t=0
v_pk_base = v_lv_ll_v * sqrt(2/3);
i_pk_base = s_base_va / (sqrt(3) * v_lv_ll_v) * sqrt(2);

p0_mw = alpha * state.p_mw;
q0_mvar = alpha * state.q_mvar;
p0_pu = (p0_mw * 1e6) / s_base_va;
q0_pu = (q0_mvar * 1e6) / s_base_va;

v_lv0 = state.v_pu * exp(1i * deg2rad(state.angle_deg));
s0_pu = complex(p0_pu, q0_pu);
i_pcc0_pu = conj(s0_pu / v_lv0);
v_c0_pu = v_lv0 + complex(rg_pu, lg_pu) * i_pcc0_pu;
z_cap_pu = rd_pu + 1.0 / (1i * cf_pu);
i_c0_pu = v_c0_pu / z_cap_pu;
i_f0_pu = i_pcc0_pu + i_c0_pu;
e_conv0_pu = v_c0_pu + complex(rf_pu, lf_pu) * i_f0_pu;

% 2) Three Controlled Voltage Sources (star-grounded on LConn, converter side on RConn)
cvs_lib = r062_entry('spsControlledVoltageSourceLib');
gnd_lib = r062_entry('spsGroundLib');
e_amp_v = abs(e_conv0_pu) * v_pk_base;
e_ang_deg = rad2deg(angle(e_conv0_pu));
cvs_r = zeros(1,3);
cvs_in = zeros(1,3);
for ph = 1:3
    xy = pos + [0 55*(ph-1) 0 55*(ph-1)];
    cname = sprintf('%s/%s_CVS_%d', model, tag, ph);
    add_block(cvs_lib, cname, 'Position', xy, ...
        'Initialize', 'on', 'Source_Type', 'AC', ...
        'Amplitude', n(e_amp_v), ...
        'Phase', n(e_ang_deg - 120*(ph-1)), ...
        'Frequency', n(f_hz));
    ch = get_param(cname, 'PortHandles');
    gname = sprintf('%s/%s_CVSGnd_%d', model, tag, ph);
    add_block(gnd_lib, gname, 'Position', xy + [-60 0 -60 0]);
    gh = get_param(gname, 'PortHandles');
    add_line(model, gh.LConn, ch.LConn, 'autorouting', 'off');
    cvs_r(ph) = ch.RConn;
    cvs_in(ph) = ch.Inport;
end

% LCL Filter (native 3-phase SPS Series RLC Branches)
rlc3_lib = r062_entry('spsThreePhaseSeriesRLCBranchLib');

lf_name = sprintf('%s/%s_Lf', model, tag);
add_block(rlc3_lib, lf_name, 'Position', pos + [110 20 110 20], ...
    'BranchType', 'RL', 'Resistance', n(rf_ohm), 'Inductance', n(lf_h));
lf_hnd = get_param(lf_name, 'PortHandles');
r062_wire(model, cvs_r, lf_hnd.LConn);

cf_name = sprintf('%s/%s_Cf', model, tag);
add_block(rlc3_lib, cf_name, 'Position', pos + [190 120 190 120], ...
    'BranchType', 'RC', 'Resistance', n(rd_ohm), 'Capacitance', n(cf_f));
cf_hnd = get_param(cf_name, 'PortHandles');
r062_wire(model, lf_hnd.RConn, cf_hnd.LConn);
for ph = 1:3
    cgname = sprintf('%s/%s_CfGnd_%d', model, tag, ph);
    add_block(gnd_lib, cgname, 'Position', pos + [250 110+40*(ph-1) 250 110+40*(ph-1)]);
    cgh = get_param(cgname, 'PortHandles');
    add_line(model, cf_hnd.RConn(ph), cgh.LConn, 'autorouting', 'off');
end

lg_name = sprintf('%s/%s_Lg', model, tag);
add_block(rlc3_lib, lg_name, 'Position', pos + [270 20 270 20], ...
    'BranchType', 'RL', 'Resistance', n(rg_ohm), 'Inductance', n(lg_h));
lg_hnd = get_param(lg_name, 'PortHandles');
r062_wire(model, lf_hnd.RConn, lg_hnd.LConn);
lg_r = lg_hnd.RConn;

% 3) PCC V-I Measurement (positive current flowing out of LCL toward step-up transformer)
vi_name = sprintf('%s/%s_VI', model, tag);
add_block(r062_entry('spsThreePhaseVIMeasurementLib'), vi_name, ...
    'Position', pos + [360 20 360 20], ...
    'VoltageMeasurement', 'phase-to-ground', 'CurrentMeasurement', 'yes', ...
    'Vpu', 'off', 'Ipu', 'off');
vi_hnd = get_param(vi_name, 'PortHandles');
r062_wire(model, lg_r, vi_hnd.LConn);

% Ground reference on delta LV PCC (1e-6 pu loss at nominal voltage, matches Reference_G<bus>)
ref_name = sprintf('%s/Reference_%s', model, tag);
add_block(r062_entry('spsThreePhaseParallelRLCLoadLib'), ref_name, ...
    'Position', pos + [360 120 360 120], ...
    'NominalVoltage', n(v_lv_ll_v), 'NominalFrequency', n(f_hz), ...
    'LoadType', 'constant Z', 'ActivePower', n(alpha * g.mva), ...
    'InductivePower', '0', 'CapacitivePower', '0');
ref_hnd = get_param(ref_name, 'PortHandles');
r062_wire(model, vi_hnd.RConn, ref_hnd.LConn);

% 4) Optional Yd1 Step-Up Transformer (Yg HV 345 kV / Delta D1 LV 20 kV)
if with_xfmr
    xfmr_name = sprintf('%s/%s_Transformer', model, tag);
    z1 = tr_audit.hv_operating_kv^2 / tr.mva;
    z2 = tr_audit.lv_rated_kv^2 / tr.mva;
    w1 = [tr_audit.hv_operating_kv*1e3 [tr_audit.r1_phase_ohm tr_audit.x1_phase_ohm]/z1];
    w2 = [tr_audit.lv_rated_kv*1e3 [tr_audit.r2_phase_ohm tr_audit.x2_phase_ohm]/z2];
    rm = tr_audit.rm_phase_ohm / z1;
    lm = 2 * rm;
    add_block(r062_entry('spsThreePhaseTransformerTwoWindingsLib'), xfmr_name, ...
        'Position', pos + [470 20 470 20], ...
        'Winding1Connection', 'Yg', 'Winding2Connection', 'Delta (D1)', ...
        'CoreType', 'Three single-phase transformers', 'UNITS', 'pu', ...
        'NominalPower', n([alpha * tr.mva * 1e6 f_hz]), ...
        'Winding1', n(w1), 'Winding2', n(w2), 'Rm', n(rm), 'Lm', n(lm), ...
        'SetSaturation', 'off');
    xh = get_param(xfmr_name, 'PortHandles');
    r062_wire(model, vi_hnd.RConn, xh.RConn);
    pcc_or_hv_ports = xh.LConn;
else
    pcc_or_hv_ports = vi_hnd.RConn;
end

% 5) Controller configuration (phasors already computed above)

i_max_pu = 1.20;
if isfield(ibr_cfg,'i_max_pu') && ~isempty(ibr_cfg.i_max_pu)
    i_max_pu = double(ibr_cfg.i_max_pu);
end
kq_lvrt = 2.0;
if isfield(ibr_cfg,'kq_lvrt') && ~isempty(ibr_cfg.kq_lvrt)
    kq_lvrt = double(ibr_cfg.kq_lvrt);
end
k2_neg = 2.0;
if isfield(ibr_cfg,'k2_neg') && ~isempty(ibr_cfg.k2_neg)
    k2_neg = double(ibr_cfg.k2_neg);
end

cfg = struct( ...
    'dt', dt, ...
    'f_hz', f_hz, ...
    'mode', mode, ...
    'neg_seq_mode', neg_seq_mode, ...
    'limiter_mode', limiter_mode, ...
    'v_pk_base', v_pk_base, ...
    'i_pk_base', i_pk_base, ...
    'v_pu', state.v_pu, ...
    'v_angle_deg', state.angle_deg, ...
    'p0_pu', p0_pu, ...
    'q0_pu', q0_pu, ...
    'i_pcc0_pu', i_pcc0_pu, ...
    'e_conv0_pu', e_conv0_pu, ...
    'r_eq_pu', rf_pu + rg_pu, ...
    'x_eq_pu', lf_pu + lg_pu, ...
    'i_max_pu', i_max_pu, ...
    'kq_lvrt', kq_lvrt, ...
    'k2_neg', k2_neg, ...
    'r_v_pu', 0.05, ...
    'x_v_pu', 0.20, ...
    'r_vi_max_pu', 0.05, ...
    'x_vi_max_pu', 0.20);

key = sprintf('R062IBR%d', g.bus);
assignin(get_param(model,'ModelWorkspace'), key, cfg);

ctrl_name = sprintf('%s/%s_Control', model, tag);
add_block('simulink/User-Defined Functions/Level-2 MATLAB S-Function', ctrl_name, ...
    'FunctionName', 'r062_ibr_control', 'Parameters', key, ...
    'Position', pos + [110 -80 180 -20]);
ctrl_h = get_param(ctrl_name, 'PortHandles');
add_line(model, vi_hnd.Outport(1), ctrl_h.Inport(1), 'autorouting', 'off');
add_line(model, vi_hnd.Outport(2), ctrl_h.Inport(2), 'autorouting', 'off');

% Demux V_conv_abc [3] to 3 Controlled Voltage Sources
demux_name = sprintf('%s/%s_Demux', model, tag);
add_block('simulink/Signal Routing/Demux', demux_name, 'Outputs', '3', ...
    'Position', pos + [220 -80 225 -30]);
dm_h = get_param(demux_name, 'PortHandles');
add_line(model, ctrl_h.Outport(1), dm_h.Inport(1), 'autorouting', 'off');
for ph = 1:3
    add_line(model, dm_h.Outport(ph), cvs_in(ph), 'autorouting', 'off');
end

% Log PCC V, I and controller telemetry
r062_log_signal(model, vi_hnd.Outport(1), sprintf('v_ibr_B%d', g.bus), pos + [450 -70 480 -50]);
r062_log_signal(model, vi_hnd.Outport(2), sprintf('i_ibr_B%d', g.bus), pos + [450 -40 480 -20]);
r062_log_signal(model, ctrl_h.Outport(2), sprintf('ibr_telem_B%d', g.bus), pos + [250 -100 280 -80]);

ibr_meta = struct('gen_bus', g.bus, 'hv_bus', tr.from_bus, 'alpha', alpha, ...
    'mode', mode, 'neg_seq_mode', neg_seq_mode, 'limiter_mode', limiter_mode, ...
    's_base_mva', alpha * g.mva, 'v_lv_kv', g.kv, 'p0_mw', p0_mw, 'q0_mvar', q0_mvar);
end

function t = n(v)
t = mat2str(v, 17);
end
