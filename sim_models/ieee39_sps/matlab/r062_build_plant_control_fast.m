function receipt = r062_build_plant_control_fast(output_dir)
% Compile an opt-in controller MEX and verify its source/binary receipt.
arguments
    output_dir char
end
here = fileparts(mfilename('fullpath'));
if ~isfolder(output_dir), mkdir(output_dir); end
stem = 'r062_plant_control_fast';
source_files = {[stem '.c'],'r062_plant_control_step.h','r062_plant_control.m'};
source = struct([]);
for k = 1:numel(source_files)
    item = struct('file',source_files{k},'sha256',file_hash(fullfile(here,source_files{k})));
    if isempty(source), source = item; else, source(end+1)=item; end %#ok<AGROW>
end
name = [stem '.' mexext];
binary = fullfile(output_dir,name);
record_path = fullfile(output_dir,'control_mex_receipt.json');
flags = 'CFLAGS=$CFLAGS -std=c99 -ffp-contract=off';
if isfile(binary) && isfile(record_path)
    previous = jsondecode(fileread(record_path));
    if isequal(previous.source(:),source(:)) && strcmp(previous.mex_extension,mexext) ...
            && strcmp(previous.matlab_release,version('-release')) && strcmp(previous.c_flags,flags) ...
            && strcmp(previous.binary_sha256,file_hash(binary))
        receipt = previous;
        return;
    end
end
work = tempname(output_dir);
mkdir(work);
cleanup = onCleanup(@() rmdir(work,'s'));
mex('-R2018a','-outdir',work,flags,fullfile(here,source_files{1}));
built = fullfile(work,name);
for k = 1:numel(source)
    assert(strcmp(source(k).sha256,file_hash(fullfile(here,source(k).file))), ...
        'Controller source changed during compilation.');
end
compiler = mex.getCompilerConfigurations('C','Selected');
compiler_name = '';
if ~isempty(compiler), compiler_name = char(compiler(1).Name); end
receipt = struct('binary',name,'binary_sha256',file_hash(built),'source',source, ...
    'mex_extension',mexext,'matlab_release',version('-release'), ...
    'architecture',computer('arch'),'api','-R2018a','c_flags',flags,'compiler',compiler_name);
pending = fullfile(work,'control_mex_receipt.json');
fid = fopen(pending,'wt');
assert(fid>=0,'Could not record MEX provenance.');
fprintf(fid,'%s\n',jsonencode(receipt,'PrettyPrint',true));
assert(fclose(fid)==0,'Could not close MEX provenance receipt.');
[ok,msg] = movefile(built,binary,'f'); assert(ok,msg);
[ok,msg] = movefile(pending,record_path,'f'); assert(ok,msg);
assert(strcmp(file_hash(binary),receipt.binary_sha256),'Final MEX differs from build receipt.');
end

function hex = file_hash(path)
fid = fopen(path,'rb');
assert(fid>=0,'Cannot open %s for hashing.',path);
cleanup = onCleanup(@() fclose(fid));
md = java.security.MessageDigest.getInstance('SHA-256');
while ~feof(fid)
    bytes = fread(fid,2^20,'*uint8');
    if ~isempty(bytes), md.update(typecast(bytes,'int8')); end
end
hex = lower(reshape(dec2hex(typecast(md.digest(),'uint8'),2).',1,[]));
end
