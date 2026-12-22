-- ============================================================================
-- RESET COMPLETO DE BASE DE DATOS (DEJAR TODO EN 0)
-- Ejecutar en Supabase -> SQL Editor cuando quieras limpiar todos los datos:
-- documentos, versiones, firmas, clientes, plantillas, carpetas y perfil.
-- ============================================================================

truncate table
  public.contract_deletion_requests,
  public.contract_signatures,
  public.contract_status_events,
  public.signing_links,
  public.contract_versions,
  public.contracts,
  public.invoices,
  public.folders,
  public.templates,
  public.clients,
  public.company_profile
restart identity cascade;

-- Opcional: si también quieres vaciar los archivos guardados en Storage
-- (logos, firmas y PDFs firmados), descomenta las siguientes líneas:
-- delete from storage.objects
-- where bucket_id in ('company-assets', 'signatures', 'signed-contracts');
