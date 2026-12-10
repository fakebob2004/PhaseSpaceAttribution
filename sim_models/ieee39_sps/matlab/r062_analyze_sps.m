function report = r062_analyze_sps(result,p,spec,meta)
% Derive gate metrics from native SI recordings without rerunning SPS.
t = result.t_s;
if isfield(result,'v_port_G30')
    v = result.v_port_G30;
    i = result.i_port_G30;
    result.p_machine_30 = sum(v.*i,2);
    result.q_machine_30 = sum(v.*(i(:,[3 1 2])-i(:,[2 3 1])),2)/sqrt(3);
end
assert(max(abs(diff(t)-meta.time_step_s))<1e-10,'Unexpected SPS output clock.');
report = meta;
report.samples = numel(t);
report.stop_s = t(end);
report.matlab_version = version;
report.power_units = 'SI V phase to ground, A, W, var';
report.amplitude_fitter = 'Least squares 60Hz cosine/sine plus DC, first and last cycle supports';
if strcmp(meta.mode,'steady')
    f = p.frequency_hz;
    early = t < (1/f-1e-12);
    late = t >= (t(end)-1/f-1e-12);
    early_mag = zeros(39,3);
    late_mag = zeros(39,3);
    for bus = 1:39
        for phase = 1:3
            key = sprintf('v_bus_%d_%d',bus,phase);
            v = result.(key);
            base = p.buses(bus).kv*1e3*sqrt(2/3);
            early_mag(bus,phase) = abs(fit_phasor(t(early),v(early),f))/base;
            late_mag(bus,phase) = abs(fit_phasor(t(late),v(late),f))/base;
        end
    end
    freqdev = zeros(1,10);
    for bus = 30:39
        freqdev(bus-29) = max(abs(result.(sprintf('speed_%d',bus))-1));
    end
    report.v_begin_pu = early_mag;
    report.v_end_pu = late_mag;
    report.speed_max_abs_deviation_pu = freqdev;
    report.voltage_max_abs_drift_pu = max(abs(late_mag-early_mag),[],'all');
    report.speed_max_abs_drift_pu = max(freqdev);
    report.threshold_pu = 1e-4;
    report.passed = report.voltage_max_abs_drift_pu<report.threshold_pu && ...
        report.speed_max_abs_drift_pu<report.threshold_pu && t(end)>=.25;
elseif strcmp(meta.mode,'b3_fault')
    active = t >= .2 & t < .3;
    first = t >= .2 & t < .2+1/p.frequency_hz;
    cycle = t >= .28-1/p.frequency_hz & t < .28;
    i = result.i_port_B3_fault;
    assert(all(isfinite(i),'all'),'Nonfinite B3 fault current.');
    report.b3_inception_s = .2;
    report.b3_isolation_command_s = .3;
    report.fault_peak_phase_ka = max(abs(i(active,:)),[],1)/1e3;
    report.fault_first_cycle_peak_phase_ka = max(abs(i(first,:)),[],1)/1e3;
    a = exp(1i*2*pi/3);
    fi = fit_phasor(t(cycle),i(cycle,:),p.frequency_hz).';
    report.fault_cycle_peak_i0_i1_i2_ka = abs([1 1 1;1 a a^2;1 a^2 a]*fi/3)/1e3;
    report.fault_cycle_rms_i0_i1_i2_ka = report.fault_cycle_peak_i0_i1_i2_ka/sqrt(2);
    report.b30_speed_min_max_pu = [min(result.speed_30) max(result.speed_30)];
    pre = t >= .18 & t < .19;
    report.b30_measured_prefault_p_mw = mean(result.p_machine_30(pre))/1e6;
    report.b30_measured_prefault_q_mvar = mean(result.q_machine_30(pre))/1e6;
    report.b30_p_range_mw = [min(result.p_machine_30) max(result.p_machine_30)]/1e6;
    report.b30_q_range_mvar = [min(result.q_machine_30) max(result.q_machine_30)]/1e6;
    if isfield(result,'v_port_G30_HV')
        report.b30_author_meter = periodic_power_at_hv(result,p.frequency_hz);
    end
    report.author_plot_reference = p.figure_2_5.figure_readout_approx;
    report.b3_conducting_paths = {'B3_2','B3_4','B3_18','B3_Load'};
    report.b3_contact_evidence = contacts(result,report.b3_conducting_paths,.3);
elseif strcmp(meta.mode,'corridor_contact')
    tags = cell(1,numel(spec.terminal_switches));
    for k = 1:numel(tags)
        bus = spec.terminal_switches(k).bus;
        other = spec.corridor(spec.corridor~=bus);
        tags{k} = sprintf('B%d_to_B%d',bus,other);
    end
    report.corridor = spec.corridor;
    report.contact_evidence = contacts(result,tags,[spec.terminal_switches.times_s]);
end
end

function met = periodic_power_at_hv(result,f)
t = result.t_s;
v = result.v_port_G30_HV;
i = result.i_port_G30_HV;
cycle = 1/f;
quarter = cycle/4;
v_quadrature = interp1(t,v,t-quarter,'linear',NaN);
support = t>=quarter;
tw = t(support);
power_mva = [sum(v.*i,2),sum(v_quadrature.*i,2)]/1e6;
integral = cumtrapz(tw,power_mva(support,:));
publish = tw>=tw(1)+cycle;
tr = tw(publish);
values = (integral(publish,:)-interp1(tw,integral,tr-cycle))/cycle;
met = struct('location','G30 step-up transformer HV side at B2', ...
    'positive_current','from transformer toward B2', ...
    'estimator','trailing one 60 Hz cycle, Q from phase voltages delayed by T/4', ...
    'unit','MW, Mvar');
met.prefault_p_q = mean(values(tr>=.18 & tr<.19,:),1);
met.p_q_at_0p28s = interp1(tr,values,.28);
around_fault = tr>=.2 & tr<.35;
[met.peak_p_q,ix] = max(values(around_fault,:),[],1);
peak_support = tr(around_fault);
met.peak_publish_times_s = peak_support(ix).';
end

function phasor = fit_phasor(t,y,f)
theta = 2*pi*f*t;
terms = [cos(theta),sin(theta),ones(size(t))]\y;
phasor = complex(terms(1,:),-terms(2,:));
end

function evidence = contacts(r,tags,command)
t = r.t_s;
rows = cell(numel(tags),3);
assert(all(command>=t(3) & command<=t(end)));
for k = 1:numel(tags)
    tag = tags{k};
    command_k = command(min(k,numel(command)));
    j = find(t >= command_k,1);
    i = r.(['i_port_' tag]);
    for ph = 1:3
        v = r.(sprintf('v_break_%s_%d',tag,ph));
        % Contact location is the first step where the measured V and I obey
        % the 1e8-ohm open path as well as a detectable contact-voltage rise.
        detected = find((abs(v(j:end))>1) & ...
            (abs(i(j:end,ph)-v(j:end)/1e8)<1e-3),1);
        row = struct('tag',tag,'phase',ph,'command_s',command_k,'detected',~isempty(detected), ...
            'sample_open_s',NaN,'pre_open_first_sample_a',NaN,'pre_open_last_sample_a',NaN, ...
            'first_open_a',NaN,'contact_v',NaN,'max_late_leakage_a',NaN, ...
            'pretrip_peak_a',NaN,'last_closed_fraction_of_peak',NaN,'zero_extrapolated_s',NaN, ...
            'open_minus_extrapolated_zero_s',NaN);
        if ~isempty(detected)
            ix = j+detected-1;
            row.sample_open_s = t(ix);
            row.pre_open_first_sample_a = i(ix-2,ph);
            row.pre_open_last_sample_a = i(ix-1,ph);
            row.first_open_a = i(ix,ph);
            row.contact_v = v(ix);
            row.max_late_leakage_a = max(abs(i(ix:end,ph)));
            pre = t>=command_k-1/60 & t<command_k;
            row.pretrip_peak_a = max(abs(i(pre,ph)));
            row.last_closed_fraction_of_peak = abs(i(ix-1,ph))/max(row.pretrip_peak_a,eps);
            slope = (i(ix-1,ph)-i(ix-2,ph))/(t(ix-1)-t(ix-2));
            if abs(slope)>eps
                row.zero_extrapolated_s = t(ix-1)-i(ix-1,ph)/slope;
                row.open_minus_extrapolated_zero_s = t(ix)-row.zero_extrapolated_s;
            end
        end
        rows{k,ph} = row;
    end
end
rows = reshape(rows.',1,[]);
evidence = [rows{:}];
end
