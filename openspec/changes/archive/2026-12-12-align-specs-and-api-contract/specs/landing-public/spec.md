# Spec Delta

## MODIFIED Requirements

### Requirement: Renderizado estático
The system **SHALL** renderizar todas las rutas públicas como páginas de HTML estático durante el build (`output: 'static'`).

#### Scenario: Página home se sirve como HTML estático
- **Given** el sitio está construido para producción
- **When** un usuario accede a `/`
- **Then** el servidor (VPS con Coolify; Nginx sirve el artefacto estático del contenedor `apps/web`) responde con HTML precompilado.

### Requirement: Design system compliance
The system **SHALL** que todos los componentes en `src/components/landing/` y `src/components/shared/` cumplan con el design system documentado en `docs/design/DESIGN.md`.

#### Scenario: No hex literals en componentes
- **GIVEN** un componente `.astro` o `.tsx` en `src/components/landing/` o `src/components/shared/`
- **WHEN** contiene un hex literal como `#00A3A3`, `#f59e0b`, `#556`, `#0077cc`
- **THEN** debe ser reemplazado por un token del sistema (`--color-teal`, `--color-warning`, etc.)

#### Scenario: No inline styles
- **GIVEN** un componente tiene inline styles (`style="font-size: 3rem; color: #556;"`)
- **WHEN** se detecta
- **THEN** debe ser reemplazado por clases Tailwind utility

#### Scenario: Tokens del sistema en colores
- **GIVEN** un componente usa colores
- **WHEN** se revisan los colores
- **THEN** usa tokens del sistema via clases Tailwind (`bg-primary`, `text-text-secondary`, etc.) en lugar de colores hardcoded

#### Scenario: Componentes huérfanos tienen estilos
- **GIVEN** un componente usa clases CSS no definidas en ningún archivo
- **WHEN** se detecta (build warning, inspección visual)
- **THEN** se crean estilos Tailwind en el markup del componente
