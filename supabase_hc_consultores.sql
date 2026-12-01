-- Huella de carbono: varios consultores por organización.
-- Los consultores de la lista `consultores_emails` pasan a ser gestores de la organización (ven y editan, como el consultor asignado);
-- el acceso a facturas (storage) y a todas las tablas hc_* se hereda porque ya depende de hc_es_gestor / hc_puede_org.
alter table public.hc_organizaciones add column if not exists consultores_emails text[] not null default '{}';

create or replace function public.hc_es_gestor(_org uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.hc_es_admin()
      or (public.hc_rol() = 'consultor' and exists (
            select 1 from public.hc_organizaciones o
            where o.id = _org
              and (o.consultor_email = (auth.jwt() ->> 'email')
                   or o.created_by = auth.uid()
                   or (auth.jwt() ->> 'email') = any (o.consultores_emails))))
$$;
