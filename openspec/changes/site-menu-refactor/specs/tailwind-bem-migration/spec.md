# Spec Delta

## REMOVED Requirements

### Requirement: Orphan components get Tailwind styles
**Reason**: All components covered by this requirement (`PackSistemas.astro`, `SolucionesModulares.astro`, `PackWebProfesional.astro`, `MetodologiaCTP.astro`, `GeneralVision.astro`) belong to `/servicios` and `/metodologia`, which are removed by this change.
**Migration**: No replacement components are introduced. The remaining legacy-component migration rules continue to apply to live components.
