function report = r062_validate_ibr_sps(fast_only, output_dir, gate_json_path, switching_only)
% Validate Submodule A (r062_add_ibr_sps.m) across hard gates G-IBR-1..5
% Emit native traces and a preliminary MATLAB check. The independent Python
% scorer publishes r062_ibr_gate.json from the retained native recordings.
arguments
    fast_only (1,1) logical = false
    output_dir char = fullfile(fileparts(fileparts(mfilename('fullpath'))), 'outputs_gates')
    gate_json_path char = ''
    switching_only (1,1) logical = false
end

here = fileparts(mfilename('fullpath'));
r062_dir = fileparts(here);
addpath(here, '-end');
addpath(fullfile(here, 'sps_measurement'), '-end');
if isempty(gate_json_path)
    gate_json_path = fullfile(output_dir, 'matlab_ibr_screening.json');
end
if ~isfolder(output_dir), mkdir(output_dir); end

p = jsondecode(fileread(fullfile(r062_dir, 'tb736_parameters.json')));
ac = jsondecode(fileread(fullfile(r062_dir, 'tb736_ac_result.json')));
f_hz = p.frequency_hz;
dt = 20e-6;
if switching_only
    [passed, cases] = run_switching_gate(p, ac, dt, f_hz, output_dir);
    report = struct('G_IBR_5', struct('passed', passed, 'cases', [cases{:}]));
    return
end

fprintf('=== Running G-IBR-1: Standalone Steady State (GFL & GFM) ===\n');
g1_gfl = run_standalone_test(p, 'G1_GFL', struct('mode','gfl_tb736','neg_seq_mode','suppress','limiter_mode','dynamic_vi'), ...
    0.60, [], '', 0, 0, false, f_hz, dt, output_dir);
g1_gfm = run_standalone_test(p, 'G1_GFM', struct('mode','gfm_c1','neg_seq_mode','suppress','limiter_mode','dynamic_vi'), ...
    0.60, [], '', 0, 0, false, f_hz, dt, output_dir);
m1_gfl = eval_g1(g1_gfl, f_hz);
m1_gfm = eval_g1(g1_gfm, f_hz);
g1_pass = m1_gfl.passed && m1_gfm.passed;
fprintf('G-IBR-1: GFL pass=%d (dP=%.4f%%, dQ=%.4f%%, THD=%.4f%%), GFM pass=%d (dP=%.4f%%, dQ=%.4f%%, THD=%.4f%%)\n', ...
    m1_gfl.passed, m1_gfl.max_p_err_pct, m1_gfl.max_q_err_pct, m1_gfl.i_thd_pct, ...
    m1_gfm.passed, m1_gfm.max_p_err_pct, m1_gfm.max_q_err_pct, m1_gfm.i_thd_pct);

fprintf('=== Running G-IBR-2: Standalone LVRT & Anti-Latching (150ms & 300ms, 0.05 pu sag) ===\n');
g2_cases = {};
cfgs2 = { ...
    struct('tag','GFL_150ms','mode','gfl_tb736','neg_seq_mode','suppress','limiter_mode','dynamic_vi','dur',0.15), ...
    struct('tag','GFL_300ms','mode','gfl_tb736','neg_seq_mode','suppress','limiter_mode','dynamic_vi','dur',0.30), ...
    struct('tag','GFM_DVI_150ms','mode','gfm_c1','neg_seq_mode','suppress','limiter_mode','dynamic_vi','dur',0.15), ...
    struct('tag','GFM_DVI_300ms','mode','gfm_c1','neg_seq_mode','suppress','limiter_mode','dynamic_vi','dur',0.30), ...
    struct('tag','GFM_CIRC_150ms','mode','gfm_c1','neg_seq_mode','suppress','limiter_mode','circular','dur',0.15), ...
    struct('tag','GFM_CIRC_300ms','mode','gfm_c1','neg_seq_mode','suppress','limiter_mode','circular','dur',0.30)};
g2_pass = true;
for idx = 1:numel(cfgs2)
    c = cfgs2{idx};
    t_clear = 0.30 + c.dur;
    t_stop = t_clear + 0.40;
    res = run_standalone_test(p, ['G2_' c.tag], c, t_stop, [0.30 t_clear], 'ABC', 0.05, 0, false, f_hz, dt, output_dir);
    met = eval_g2(res, c.mode, 0.30, t_clear, f_hz);
    met.tag = c.tag;
    g2_cases{idx} = met;
    g2_pass = g2_pass && met.passed;
    fprintf('  %s: pass=%d | I_f_pk=%.3f pu, I_f_ss=%.3f pu | post Z_VI=%.4f, lim_min=%.4f, P_rec=%.3f pu, Vdc_min=%.3f\n', ...
        c.tag, met.passed, met.fault_first_half_peak_pu, met.fault_ss_imag_pu, ...
        met.post_mean_z_vi_pu, met.post_min_limit_ratio, met.post_p_ratio, met.vdc_min_pu);
end

if fast_only
    report = struct('schema','r062.ibr_gate.v1','fast_only',true, ...
        'all_passed', g1_pass && g2_pass, ...
        'G_IBR_1', struct('passed',g1_pass,'gfl',m1_gfl,'gfm',m1_gfm), ...
        'G_IBR_2', struct('passed',g2_pass,'cases',[g2_cases{:}]));
    fprintf('Fast-only check finished (G1&G2 all_passed=%d)\n', report.all_passed);
    return;
end

fprintf('=== Running G-IBR-3: Asymmetric Sequence Contract (AG & BC, suppress vs inject) ===\n');
cfgs3 = { ...
    struct('tag','GFL_AG_suppress','mode','gfl_tb736','neg_seq_mode','suppress','limiter_mode','dynamic_vi','ftype','AG'), ...
    struct('tag','GFL_AG_inject',  'mode','gfl_tb736','neg_seq_mode','inject',  'limiter_mode','dynamic_vi','ftype','AG'), ...
    struct('tag','GFL_BC_suppress','mode','gfl_tb736','neg_seq_mode','suppress','limiter_mode','dynamic_vi','ftype','BC'), ...
    struct('tag','GFL_BC_inject',  'mode','gfl_tb736','neg_seq_mode','inject',  'limiter_mode','dynamic_vi','ftype','BC')};
g3_cases = {};
g3_pass = true;
for idx = 1:numel(cfgs3)
    c = cfgs3{idx};
    res = run_standalone_test(p, ['G3_' c.tag], c, 0.55, [0.25 0.40], c.ftype, 0.25, 0, true, f_hz, dt, output_dir);
    met = eval_g3(res, c.neg_seq_mode, c.ftype, f_hz);
    met.tag = c.tag;
    g3_cases{idx} = met;
    g3_pass = g3_pass && met.passed;
    fprintf('  %s: pass=%d | |I2|/|I1|=%.4f, ang(I2/U2)=%.1f deg, HV_I0=%.1f A\n', ...
        c.tag, met.passed, met.i2_over_i1, met.ang_i2_u2_deg, met.hv_i0_peak_a);
end

fprintf('=== Running G-IBR-4: Full-Grid IEEE 39 TB 736 Steady State (B38->B29 & B35->B22) ===\n');
cfgs4 = { ...
    struct('tag','B38_a050_gfl','gen_bus',38,'alpha',0.50,'mode','gfl_tb736'), ...
    struct('tag','B38_a100_gfl','gen_bus',38,'alpha',1.00,'mode','gfl_tb736'), ...
    struct('tag','B35_a050_gfl','gen_bus',35,'alpha',0.50,'mode','gfl_tb736'), ...
    struct('tag','B35_a100_gfl','gen_bus',35,'alpha',1.00,'mode','gfl_tb736'), ...
    struct('tag','B38_a100_gfm','gen_bus',38,'alpha',1.00,'mode','gfm_c1')};
g4_cases = {};
g4_pass = true;
for idx = 1:numel(cfgs4)
    c = cfgs4{idx};
    spec = struct('mode','steady','stop_s',0.50,'dt',dt, ...
        'model_name',['R062_G4_' c.tag], ...
        'ibr_plants',struct('gen_bus',c.gen_bus,'alpha',c.alpha,'mode',c.mode, ...
            'neg_seq_mode','suppress','limiter_mode','dynamic_vi'));
    res = run_grid_case(p, ac, spec, fullfile(output_dir, ['g4_' c.tag '_raw.mat']));
    met = eval_g4(res, p, ac, f_hz);
    met.tag = c.tag;
    g4_cases{idx} = met;
    g4_pass = g4_pass && met.passed;
    fprintf('  %s: pass=%d | V_drift=%.2e pu, w_dev=%.2e pu, AC_dV=%.2e pu, AC_dAng=%.3f deg\n', ...
        c.tag, met.passed, met.max_v_drift_pu, met.max_speed_dev_pu, met.max_ac_dv_pu, met.max_ac_dang_deg);
end

[g5_pass, g5_cases] = run_switching_gate(p, ac, dt, f_hz, output_dir);

report = struct( ...
    'schema', 'r062.ibr_gate.v1', ...
    'all_passed', g1_pass && g2_pass && g3_pass && g4_pass && g5_pass, ...
    'G_IBR_1', struct('passed',g1_pass,'gfl',m1_gfl,'gfm',m1_gfm), ...
    'G_IBR_2', struct('passed',g2_pass,'cases',[g2_cases{:}]), ...
    'G_IBR_3', struct('passed',g3_pass,'cases',[g3_cases{:}]), ...
    'G_IBR_4', struct('passed',g4_pass,'cases',[g4_cases{:}]), ...
    'G_IBR_5', struct('passed',g5_pass,'cases',[g5_cases{:}]));

fid = fopen(gate_json_path, 'w');
assert(fid >= 0, 'Cannot open gate json: %s', gate_json_path);
fwrite(fid, jsonencode(report, 'PrettyPrint', true));
fclose(fid);
fprintf('Saved %s (all_passed=%d)\n', gate_json_path, report.all_passed);
end

function [g5_pass, g5_cases] = run_switching_gate(p, ac, dt, f_hz, output_dir)
fprintf('=== Running G-IBR-5: Full-Grid IEEE 39 Fault & Switching (B38->B29 alpha=1.00) ===\n');
ibr_b38 = struct('gen_bus',38,'alpha',1.00,'mode','gfl_tb736','neg_seq_mode','suppress','limiter_mode','dynamic_vi');
sw_open = [ ...
    struct('bus',15,'initial_state','closed','phases',[1 1 1],'times_s',0.20), ...
    struct('bus',16,'initial_state','closed','phases',[1 1 1],'times_s',0.20)];
sw_fault = [ ...
    struct('bus',28,'initial_state','closed','phases',[1 1 1],'times_s',0.28), ...
    struct('bus',29,'initial_state','closed','phases',[1 1 1],'times_s',0.28)];
ports_watch = [28 29; 29 28; 15 16; 16 15];

spec_abc = struct('mode','corridor_contact','stop_s',0.55,'dt',dt, ...
    'model_name','R062_G5_ABC','corridor',[28 29],'fraction',0.50, ...
    'fault_type','ABC','ohms',0.05,'fault_times_s',[0.20 0.36], ...
    'terminal_switches',sw_fault,'monitored_ports',ports_watch, ...
    'inspection_buses',[28 29 15 16],'ibr_plants',ibr_b38);
spec_ag = struct('mode','corridor_contact','stop_s',0.55,'dt',dt, ...
    'model_name','R062_G5_AG','corridor',[28 29],'fraction',0.50, ...
    'fault_type','AG','ohms',75.0,'fault_times_s',[0.20 0.36], ...
    'terminal_switches',sw_fault,'monitored_ports',ports_watch, ...
    'inspection_buses',[28 29 15 16],'ibr_plants',ibr_b38);
spec_n1 = struct('mode','corridor_contact','stop_s',0.55,'dt',dt, ...
    'model_name','R062_G5_N1','corridor',[15 16],'fraction',0.50, ...
    'fault_type','','ohms',0,'fault_times_s',[], ...
    'terminal_switches',sw_open,'monitored_ports',ports_watch, ...
    'inspection_buses',[28 29 15 16],'ibr_plants',ibr_b38);

g5_specs = {spec_abc, spec_ag, spec_n1};
g5_tags = {'ABC_0p05ohm', 'AG_75ohm', 'N1_line_open'};
g5_cases = {};
g5_pass = true;
for idx = 1:3
    res = run_grid_case(p, ac, g5_specs{idx}, fullfile(output_dir, ['g5_' g5_tags{idx} '_raw.mat']));
    met = eval_g5(res, g5_specs{idx}, f_hz);
    met.tag = g5_tags{idx};
    g5_cases{idx} = met;
    g5_pass = g5_pass && met.passed;
    fprintf('  %s: pass=%d | max_res_I=%.3f A, post_hf_floor=%.2e pu\n', ...
        g5_tags{idx}, met.passed, met.max_residual_current_a, met.post_clear_hf_floor_pu);
end
end

function res = run_standalone_test(p, tag, cfg_in, stop_s, fault_times, fault_type, target_sag_pu, ~, with_xfmr, f_hz, dt, output_dir)
model = ['R062_IBR_TB_' tag];
if bdIsLoaded(model), close_system(model, 0); end
new_system(model);
cleanup = onCleanup(@() close_system(model, 0));
set_param(model, 'SolverType', 'Fixed-step', 'Solver', 'FixedStepDiscrete', ...
    'FixedStep', n(dt), 'StopTime', n(stop_s), 'ReturnWorkspaceOutputs', 'on', ...
    'SaveTime', 'off', 'SaveOutput', 'off');
add_block(r062_entry('spspowerguiLib'), [model '/powergui'], ...
    'SimulationMode', 'Discrete', 'SampleTime', n(dt), 'frequency', n(f_hz), 'frequencyindice', n(f_hz));

g = p.generators(9); % B38 1000 MVA, 20 kV base
tr = p.generator_transformers(9);
tr_audit = p.author_reference.transformer_winding_audit.G38;
state = struct('bus',38,'kv',20,'v_pu',1.02,'angle_deg',95.0,'p_mw',800.0,'q_mvar',100.0,'online',true);

[pcc_port, ~] = r062_add_ibr_sps(model, g, tr, tr_audit, state, cfg_in, f_hz, dt, [100 100 170 148], with_xfmr);

if with_xfmr
    v_bus_ll = 345e3;
    z_bus_base = (v_bus_ll^2) / (g.mva * 1e6);
    v_hv_0 = state.v_pu * exp(1i * deg2rad(state.angle_deg - 90 + 30)); % account for Yd1 +30 deg from LV to HV
    % Wait: compute exact Thevenin grid source from IBR HV injection!
    % Simpler: connect HV side via Z_xfmr + Z_grid to 345 kV stiff grid source; solve exact steady source phasor!
    z_tr_pu = complex(tr_audit.r1_phase_ohm, tr_audit.x1_phase_ohm)/(tr_audit.hv_operating_kv^2/tr.mva) + ...
              complex(tr_audit.r2_phase_ohm, tr_audit.x2_phase_ohm)/(tr_audit.lv_rated_kv^2/tr.mva);
    % Actually let's measure HV port VI and put fault on HV bus!
    vi_hv = add_block(r062_entry('spsThreePhaseVIMeasurementLib'), [model '/VI_HV'], ...
        'Position', [700 100 740 150], 'VoltageMeasurement', 'phase-to-ground', ...
        'CurrentMeasurement', 'yes', 'Vpu', 'off', 'Ipu', 'off');
    vh = get_param(vi_hv, 'PortHandles');
    r062_wire(model, pcc_port, vh.LConn);
    r062_log_signal(model, vh.Outport(1), 'v_hv', [800 80 830 100]);
    r062_log_signal(model, vh.Outport(2), 'i_hv', [800 110 830 130]);

    % Grid impedance Z1 = 0.08 pu, Z0 = 0.08 pu -> stiff Yg Three-Phase Source
    r_g = 0.01 * z_bus_base; l_g = 0.12 * z_bus_base / (2*pi*f_hz);
    z_br = add_block(r062_entry('spsThreePhaseSeriesRLCBranchLib'), [model '/Z_grid'], ...
        'Position', [820 100 880 150], 'BranchType', 'RL', 'Resistance', n(r_g), 'Inductance', n(l_g));
    zh = get_param(z_br, 'PortHandles');
    r062_wire(model, vh.RConn, zh.LConn);

    % Exact AC source behind Z_tr + Z_grid (including Yd1 30 deg shift and tap 1.025):
    % Note GeneratorTransformer Yg-D1: V_hv_pu / (tap) leads V_lv_pu by +30 deg!
    v_lv_c = state.v_pu * exp(1i * deg2rad(state.angle_deg));
    s_pu = complex(state.p_mw, state.q_mvar) / g.mva;
    i_lv_c = conj(s_pu / v_lv_c);
    v_hv_c = (v_lv_c + z_tr_pu * i_lv_c) * tr.tap * exp(1i * deg2rad(30));
    i_hv_c = i_lv_c / tr.tap * exp(1i * deg2rad(30));
    z_grid_pu = complex(0.01, 0.12);
    v_src_c = v_hv_c - z_grid_pu * i_hv_c;

    src = add_block(r062_entry('spsThreePhaseSourceLib'), [model '/GridSrc'], ...
        'Position', [940 100 990 150], 'InternalConnection', 'Yg', ...
        'Voltage', n(abs(v_src_c) * v_bus_ll), 'PhaseAngle', n(rad2deg(angle(v_src_c))), ...
        'Frequency', n(f_hz), 'NonIdealSource', 'off');
    sh = get_param(src, 'PortHandles');
    r062_wire(model, zh.RConn, sh.RConn);

    if ~isempty(fault_times)
        apply_fault(model, vh.RConn, fault_times, fault_type, 1.0, z_bus_base, [760 220 820 270]);
    end
else
    v_bus_ll = g.kv * 1e3;
    z_bus_base = (v_bus_ll^2) / (g.mva * 1e6);
    w0 = 2 * pi * f_hz;
    % Split external impedance: Z1 (PCC -> FaultBus) = 0.04 pu, Z2 (FaultBus -> Grid) = 0.14 pu
    r1 = 0.004 * z_bus_base; l1 = 0.04 * z_bus_base / w0;
    r2 = 0.012 * z_bus_base; l2 = 0.14 * z_bus_base / w0;
    z1b = add_block(r062_entry('spsThreePhaseSeriesRLCBranchLib'), [model '/Z1'], ...
        'Position', [680 100 740 150], 'BranchType', 'RL', 'Resistance', n(r1), 'Inductance', n(l1));
    z2b = add_block(r062_entry('spsThreePhaseSeriesRLCBranchLib'), [model '/Z2'], ...
        'Position', [820 100 880 150], 'BranchType', 'RL', 'Resistance', n(r2), 'Inductance', n(l2));
    z1h = get_param(z1b, 'PortHandles');
    z2h = get_param(z2b, 'PortHandles');
    r062_wire(model, pcc_port, z1h.LConn);
    r062_wire(model, z1h.RConn, z2h.LConn);

    v_pcc_c = state.v_pu * exp(1i * deg2rad(state.angle_deg));
    s_pu = complex(state.p_mw, state.q_mvar) / g.mva;
    i_pcc_c = conj(s_pu / v_pcc_c);
    z_ext_pu = complex(0.016, 0.18);
    v_src_c = v_pcc_c - z_ext_pu * i_pcc_c;

    src = add_block(r062_entry('spsThreePhaseSourceLib'), [model '/GridSrc'], ...
        'Position', [940 100 990 150], 'InternalConnection', 'Yg', ...
        'Voltage', n(abs(v_src_c) * v_bus_ll), 'PhaseAngle', n(rad2deg(angle(v_src_c))), ...
        'Frequency', n(f_hz), 'NonIdealSource', 'off');
    sh = get_param(src, 'PortHandles');
    r062_wire(model, z2h.RConn, sh.RConn);

    if ~isempty(fault_times)
        % Choose fault resistance so FaultBus sags to target_sag_pu (~0.05 pu)
        z_grid_mag = abs(complex(0.012, 0.14));
        rf_ohm = max(1e-4, (target_sag_pu / max(1 - target_sag_pu, 0.1)) * z_grid_mag * z_bus_base);
        apply_fault(model, z1h.RConn, fault_times, fault_type, rf_ohm, z_bus_base, [760 220 820 270]);
    end
end

out = sim(model);
res = extract_signals(out, dt);
save(fullfile(output_dir, [tag '_raw.mat']), 'res', '-v7');
end

function apply_fault(model, node_ports, times, kind, rf_ohm, ~, pos)
grounded = contains(kind, 'G');
if strcmp(kind, 'ABC')
    fa='on'; fb='on'; fc='on'; fg='on';
    leg = max(1e-4, rf_ohm * 0.5); earth = max(1e-6, rf_ohm * 0.5);
else
    fa = toggle(contains(kind,'A'));
    fb = toggle(contains(kind,'B'));
    fc = toggle(contains(kind,'C'));
    fg = toggle(grounded);
    if grounded
        leg = max(1e-4, rf_ohm); earth = 1e-4;
    else
        leg = max(1e-4, rf_ohm * 0.5); earth = 1e-6;
    end
end
fb_blk = add_block(r062_entry('spsThreePhaseFaultLib'), [model '/Fault'], ...
    'Position', pos, 'InitialStates', '0', 'FaultA', fa, 'FaultB', fb, 'FaultC', fc, ...
    'GroundFault', fg, 'SwitchTimes', mat2str(times(:)', 17), 'External', 'off', ...
    'FaultResistance', n(leg), 'GroundResistance', n(earth), ...
    'SnubberResistance', '1e4', 'SnubberCapacitance', 'inf');
fh = get_param(fb_blk, 'PortHandles');
r062_wire(model, node_ports, fh.LConn);
end

function res = run_grid_case(p, ac, spec, dest)
[model, meta] = r062_build_sps_ext(p, ac, spec);
cleanup = onCleanup(@() close_system(model, 0));
out = sim(model);
res = extract_signals(out, meta.time_step_s);
res.meta = meta;
save(dest, 'res', 'spec', 'meta', '-v7');
end

function res = extract_signals(out, dt)
keys = sort(out.who());
res = struct();
for k = 1:numel(keys)
    sig = out.get(keys{k});
    if isa(sig, 'timeseries')
        if ~isfield(res, 't_s'), res.t_s = sig.Time(:); end
        res.(keys{k}) = squeeze(sig.Data);
    end
end
assert(max(abs(diff(res.t_s) - dt)) < 1e-10, 'Unexpected solver clock.');
end

function m = eval_g1(res, f_hz)
t = res.t_s;
tel = res.ibr_telem_B38; % [P, Q, V+, I, Vdc, Z_VI, limit_ratio, freq]
assert(all(isfinite(tel), 'all'), 'Non-finite telemetry in G-IBR-1.');
w = t >= 0.20 & t <= 0.60;
p_err = max(abs(tel(w,1) - 0.80)) / 0.80 * 100;
q_err = max(abs(tel(w,2) - 0.10)) / 1.00 * 100; % Q on S_base (since Q_ref=0.10 pu)
v_err = max(abs(tel(w,3) - 1.02));
% Compute THD of phase A current in last 6 cycles
w_thd = t >= 0.45 & t <= 0.55;
ia = res.i_ibr_B38(w_thd, 1);
N = numel(ia);
Y = abs(fft(ia - mean(ia)));
[~, kfund] = max(Y(2:floor(N/2)));
kfund = kfund + 1;
fund = Y(kfund);
harm = sqrt(sum(Y(2:floor(N/2)).^2) - fund^2);
thd_pct = harm / max(fund, 1e-9) * 100;
passed = (p_err < 0.5) && (q_err < 0.5) && (v_err < 1e-3) && (thd_pct < 0.5);
m = struct('passed',passed,'max_p_err_pct',p_err,'max_q_err_pct',q_err, ...
    'max_v_err_pu',v_err,'i_thd_pct',thd_pct);
end

function m = eval_g2(res, mode, t_on, t_clear, ~)
t = res.t_s;
tel = res.ibr_telem_B38;
assert(all(isfinite(tel), 'all'), 'Non-finite telemetry in G-IBR-2.');
i_pk_base = 1000e6 / (sqrt(3) * 20e3) * sqrt(2);
i_abc_pu = abs(res.i_ibr_B38) / i_pk_base;

half_cyc = t >= t_on & t < t_on + 0.010;
fault_ss = t >= t_on + 0.050 & t < t_clear;
post_300 = t >= t_clear + 0.250 & t <= t_clear + 0.350;

f_half_pk = max(i_abc_pu(half_cyc, :), [], 'all');
f_ss_imag = mean(tel(fault_ss, 4));
f_ss_q = mean(tel(fault_ss, 2));
% Time to reach 1.15 pu for GFL
idx_lim = find(t >= t_on & tel(:,4) >= 1.15, 1, 'first');
t_to_lim_ms = Inf;
if ~isempty(idx_lim), t_to_lim_ms = (t(idx_lim) - t_on) * 1e3; end

post_z_vi = mean(tel(post_300, 6));
post_lim_min = min(tel(t >= t_clear + 0.200, 7));
post_p_ratio = mean(tel(post_300, 1)) / 0.80;
vdc_min = min(tel(:, 5));

if strcmp(mode, 'gfl_tb736')
    fault_ok = (t_to_lim_ms < 10.0) && (f_ss_imag >= 1.15) && (f_ss_imag <= 1.25) && (f_ss_q > 0);
else
    fault_ok = (f_half_pk < 2.0) && (f_ss_imag >= 1.15) && (f_ss_imag <= 1.28);
end
anti_latch_ok = (post_z_vi < 0.05) && (post_lim_min > 0.999) && (post_p_ratio >= 0.95) && (vdc_min > 0.70);
m = struct('passed', fault_ok && anti_latch_ok, ...
    'fault_first_half_peak_pu', f_half_pk, 'fault_ss_imag_pu', f_ss_imag, ...
    'fault_ss_q_pu', f_ss_q, 't_to_limit_ms', t_to_lim_ms, ...
    'post_mean_z_vi_pu', post_z_vi, 'post_min_limit_ratio', post_lim_min, ...
    'post_p_ratio', post_p_ratio, 'vdc_min_pu', vdc_min);
end

function m = eval_g3(res, neg_mode, ~, f_hz)
t = res.t_s;
w = t >= 0.30 & t < 0.38;
a = exp(1i * 2 * pi / 3);
T = [1 1 1; 1 a a^2; 1 a^2 a] / 3;
v_ph = fit_phasor_mat(t(w), res.v_ibr_B38(w,:), f_hz);
i_ph = fit_phasor_mat(t(w), res.i_ibr_B38(w,:), f_hz);
v_seq = T * v_ph.';
i_seq = T * i_ph.';
i2_over_i1 = abs(i_seq(3)) / max(abs(i_seq(2)), 1e-6);
ang_i2_u2 = rad2deg(angle(i_seq(3) / v_seq(3)));
% Wrap to [-180, 180]
ang_i2_u2 = mod(ang_i2_u2 + 180, 360) - 180;
hv_i0_peak = max(abs(sum(res.i_hv(w,:), 2))) / 3;

if strcmp(neg_mode, 'suppress')
    ok = (i2_over_i1 < 0.05);
else
    ok = (ang_i2_u2 >= -105) && (ang_i2_u2 <= -75);
end
m = struct('passed', ok, 'i2_over_i1', i2_over_i1, ...
    'ang_i2_u2_deg', ang_i2_u2, 'hv_i0_peak_a', hv_i0_peak);
end

function m = eval_g4(res, p, ac, f_hz)
t = res.t_s;
early = t < (1/f_hz - 1e-12);
late = t >= (t(end) - 1/f_hz - 1e-12);
early_c = zeros(39,3); late_c = zeros(39,3);
has_bus = false(39,1);
for bus = 1:39
    if ~isfield(res, sprintf('v_bus_%d_1', bus)), continue; end
    has_bus(bus) = true;
    for ph = 1:3
        v = res.(sprintf('v_bus_%d_%d', bus, ph));
        base = p.buses(bus).kv * 1e3 * sqrt(2/3);
        early_c(bus,ph) = fit_phasor_mat(t(early), v(early), f_hz) / base;
        late_c(bus,ph)  = fit_phasor_mat(t(late),  v(late),  f_hz) / base;
    end
end
a = exp(1i * 2 * pi / 3);
pos_early = (early_c * [1; a; a^2]) / 3;
pos_late  = (late_c  * [1; a; a^2]) / 3;
hv_idx = ([p.buses.kv] == 345)' & ([p.buses.bus] <= 29)' & has_bus;
max_v_drift = max(abs(abs(pos_late(hv_idx)) - abs(pos_early(hv_idx))));

% Remaining synchronous machine max speed deviation
max_w_dev = 0;
for bus = 30:39
    fn = sprintf('speed_%d', bus);
    if isfield(res, fn)
        max_w_dev = max(max_w_dev, max(abs(res.(fn) - 1.0)));
    end
end

% Compare pre-fault 345 kV AC buses against TB 736 ac_result
ac_v = zeros(39,1); ac_ang = zeros(39,1);
ac_buses = ac.buses;
if ~iscell(ac_buses), ac_buses = num2cell(ac_buses); end
for k = 1:numel(ac_buses)
    b = ac_buses{k};
    ac_v(b.bus) = b.v_pu;
    ac_ang(b.bus) = b.angle_deg;
end
% Note fit_phasor_mat returns c - 1i*s, which maps sin(w*t + ang_ac + 90) -> exp(1i*ang_ac)
sim_ang = rad2deg(angle(pos_late));
dang = mod((sim_ang - ac_ang) + 180, 360) - 180;
% Center relative to slack/B39 to remove global reference offset if any, or check direct match
dv_ac = max(abs(abs(pos_late(hv_idx)) - ac_v(hv_idx)));
dang_ac = max(abs(dang(hv_idx)));

passed = (max_v_drift < 5e-4) && (max_w_dev < 5e-5) && (dv_ac < 0.002) && (dang_ac < 0.10);
m = struct('passed', passed, 'max_v_drift_pu', max_v_drift, ...
    'max_speed_dev_pu', max_w_dev, 'max_ac_dv_pu', dv_ac, 'max_ac_dang_deg', dang_ac);
end

function m = eval_g5(res, spec, f_hz)
t = res.t_s;
sw = spec.terminal_switches;
t_open = max([sw.times_s]);
% Check breaker residual current 60 ms after open command (natural current-zero extinction)
w_res = t >= t_open + 0.060;
max_res_i = 0;
for k = 1:numel(sw)
    b = sw(k).bus;
    o = spec.corridor(spec.corridor ~= b);
    ip = res.(sprintf('i_port_B%d_to_B%d', b, o));
    max_res_i = max(max_res_i, max(abs(ip(w_res,:)), [], 'all'));
end
% Check high-frequency quiet floor on bus voltages 100..250 ms post clear
w_hf = t >= t_open + 0.100 & t <= t_open + 0.250;
hf_floor = 0;
for bus = [28 29 15 16]
    fn = sprintf('v_bus_%d_1', bus);
    if isfield(res, fn)
        v = res.(fn) / (345e3 * sqrt(2/3));
        % Remove 60 Hz fundamental + harmonics <= 3rd? No, fit 60 Hz, then apply high-pass
        % (2nd difference normalized by 2, plus check against 2*pi*60*dt) to isolate high-freq ringing > 1 kHz
        fit_v = fit_wave(t(w_hf), v(w_hf), f_hz);
        resid = v(w_hf) - fit_v;
        d2 = diff(resid, 2) / sqrt(6);
        hf_floor = max(hf_floor, sqrt(mean(d2.^2)));
    end
end
passed = (max_res_i < 2.0) && (hf_floor < 5e-5);
m = struct('passed', passed, 'max_residual_current_a', max_res_i, ...
    'post_clear_hf_floor_pu', hf_floor);
end

function ph = fit_phasor_mat(t, y, f)
a = 2 * pi * f * t;
A = [cos(a), sin(a), ones(size(a))];
coef = A \ y;
ph = coef(1,:) - 1i * coef(2,:);
end

function yfit = fit_wave(t, y, f)
a = 2 * pi * f * t;
A = [cos(a), sin(a), ones(size(a))];
coef = A \ y;
yfit = A * coef;
end

function v = toggle(flag)
if flag, v = 'on'; else, v = 'off'; end
end

function t = n(v)
t = mat2str(v, 17);
end
