function [result,report] = r062_run_sps(parameter_path,ac_path,spec,output_dir)
% Run from an arbitrary working directory and persist raw SI SPS observations.
arguments
    parameter_path char
    ac_path char
    spec struct
    output_dir char
end
here = fileparts(mfilename('fullpath'));
addpath(fullfile(here,'..','..','..','tgrid'));
p = jsondecode(fileread(parameter_path));
ac = jsondecode(fileread(ac_path));
[model,meta] = r062_build_sps(p,ac,spec);
cleanup = onCleanup(@() close_system(model,0));
if ~isfolder(output_dir), mkdir(output_dir); end
stem = fullfile(output_dir,meta.mode);
model_dir = fullfile(output_dir,meta.mode);
if ~isfolder(model_dir), mkdir(model_dir); end
save_system(model,fullfile(model_dir,[model '.slx']));
out = sim(model);
keys = sort(out.who());
result = struct();
for k = 1:numel(keys)
    sig = out.get(keys{k});
    if isa(sig,'timeseries')
        if ~isfield(result,'t_s'), result.t_s = sig.Time(:); end
        assert(isequal(sig.Time(:),result.t_s),'Clock differs for %s.',keys{k});
        result.(keys{k}) = squeeze(sig.Data);
    end
end
save([stem '_raw.mat'],'result','spec','meta','-v7');
report = r062_analyze_sps(result,p,spec,meta);
fid = fopen([stem '_evidence.json'],'w');
assert(fid>=0,'Unable to open evidence output.');
closer = onCleanup(@() fclose(fid));
fprintf(fid,'%s\n',jsonencode(report,'PrettyPrint',true));
end
