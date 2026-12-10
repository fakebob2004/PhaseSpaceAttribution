function r062_native_worker(queue_dir, source_dir)
% Transport only. Keep this entry point outside the electrical source digest.
addpath(source_dir,'-begin');
fprintf('R062 MATLAB tempdir: %s\n',tempdir);
request = fullfile(queue_dir,'request.json');
response = fullfile(queue_dir,'response.json');
mex_path = '';
while true
    if ~isfile(request)
        pause(.10);
        continue;
    end
    job = jsondecode(fileread(request));
    delete(request);
    if strcmp(job.action,'stop')
        return;
    end
    assert(strcmp(job.action,'record'),'Unknown native worker request.');
    if ~strcmp(mex_path,job.mex_path)
        if ~isempty(mex_path), rmpath(mex_path); end
        mex_path = job.mex_path;
        if ~isempty(mex_path), addpath(mex_path,'-begin'); end
    end
    cd(job.working_dir);
    if isfile(job.log_path), delete(job.log_path); end
    diary(job.log_path);
    fprintf('R062 MATLAB %s, case %s\n',version('-release'),job.case_id);
    reply = struct('case_id',job.case_id,'ok',false,'message','');
    try
        r062_record_case(job.parameter_path,job.ac_path,job.spec_path,job.destination);
        % The native SPS libraries can cache electrical state across models
        % even though r062_record_case closes its model. Retain the MATLAB
        % process, and reset loaded diagrams and executable caches per case.
        bdclose('all');
        try Simulink.sdi.clear; catch, end
        clear functions
        clear mex
        reply.ok = true;
    catch err
        fprintf(2,'%s\n',getReport(err,'extended','hyperlinks','off'));
        reply.message = err.message;
    end
    diary off
    cd(queue_dir);
    pending = [response '.tmp'];
    file = fopen(pending,'w');
    assert(file>=0,'Unable to write native worker response.');
    fprintf(file,'%s\n',jsonencode(reply));
    fclose(file);
    [ok,msg] = movefile(pending,response,'f');
    assert(ok,msg);
end
end
