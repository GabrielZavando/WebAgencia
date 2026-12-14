# Spec Delta

## ADDED Requirements

### Requirement: Navegación de medios en el Sidebar

The system **SHALL** habilitar el enlace "Medios" del Sidebar apuntando a `/admin/media`.

#### Scenario: Enlace habilitado
- **WHEN** el usuario autenticado ve el Sidebar del admin
- **THEN** el enlace "Medios" no está deshabilitado y navega a `/admin/media`

#### Scenario: Estado activo
- **WHEN** el usuario está en `/admin/media`
- **THEN** el enlace "Medios" se muestra como activo

### Requirement: Página de gestión de medios servida por el panel

The system **SHALL** servir la página de gestión de medios en la ruta `/admin/media` desde `apps/admin` (Astro SSR), renderizada en servidor con la isla React de la biblioteca de medios en modo página completa hidratada en el cliente.

#### Scenario: Ruta renderizada en servidor
- **WHEN** un usuario accede a `/admin/media`
- **THEN** la aplicación `apps/admin` responde con HTML generado en servidor
- **AND** la isla de la biblioteca de medios en modo página se hidrata en el cliente

#### Scenario: Acceso restringido al panel
- **GIVEN** la página `/admin/media` está protegida por la autenticación del panel
- **WHEN** un usuario no autenticado accede a la página
- **THEN** es redirigido al login siguiendo el mismo mecanismo del resto de rutas `/admin/*`
