function r062_add_case(model,spec,p,buses,libs)
% Commission a matching unloaded spare at a named transmission bus.
if ~isfield(spec,'inrush_bus') || isempty(spec.inrush_bus), return; end
bus = spec.inrush_bus;
tr = p.load_transformers([p.load_transformers.from_bus] == bus);
assert(isscalar(tr),'Expected one terminal load transformer at the inrush study bus.');
% Table 2-4 current/flux pairs; use the same own-base convention as the on-line transformer.
sat = [0 0; p.saturation.imag_pu(:) p.saturation.flux_pu(:)];
winding = .5*[tr.r_pu tr.x_pu];
loc = [1580 100 1680 180];
name = sprintf('%s/UnloadedTransformer_B%d',model,bus);
add_block(libs.two,name,'Position',loc,'Winding1Connection','Yg','Winding2Connection','Delta (D1)', ...
    'CoreType','Three single-phase transformers','UNITS','pu','NominalPower',mat2str([tr.mva*1e6 60],17), ...
    'Winding1',mat2str([tr.kv1*1e3*tr.tap winding],17),'Winding2',mat2str([tr.kv2*1e3 winding],17), ...
    'SetSaturation','on','Saturation',mat2str(sat,17),'Rm','500','Lm','inf', ...
    'SetInitialFlux','on','InitialFluxes','[0 0 0]','DiscreteSolver','Trapezoidal robust');
h = get_param(name,'PortHandles');
% The secondary has no load or conductive external path.
outer = r062_device_contact(model,h.LConn,spec,'inrush',bus,loc+[-120 0 -120 0]);
r062_wire(model,buses{bus},outer);
end
