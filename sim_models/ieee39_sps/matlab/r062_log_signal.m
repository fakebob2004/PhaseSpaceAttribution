function r062_log_signal(model,source,tag,pos)
name = [model '/Log_' tag];
add_block('simulink/Sinks/To Workspace',name,'VariableName',tag, ...
    'SaveFormat','Timeseries','MaxDataPoints','inf','Position',pos);
h = get_param(name,'PortHandles');
r062_wire(model,source,h.Inport);
end
