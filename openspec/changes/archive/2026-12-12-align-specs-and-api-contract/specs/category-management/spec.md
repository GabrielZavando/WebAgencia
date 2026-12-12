# Spec Delta

## ADDED Requirements

### Requirement: Obtener categoría por ID (público)
The system **SHALL** exponer `GET /api/v1/categories/:id` sin autenticación, retornando `{ data: Category }` para un ID existente y `404` para un ID inexistente.

#### Scenario: Categoría existente
- **WHEN** un cliente sin token hace `GET /api/v1/categories/cat123`
- **THEN** recibe `200` con `data` conteniendo `id`, `name`, `slug`, `description`, `created_at` y `updated_at`

#### Scenario: Categoría inexistente
- **WHEN** un cliente hace `GET /api/v1/categories/id-inexistente`
- **THEN** recibe `404` con mensaje `"Categoría no encontrada"`
