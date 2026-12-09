-- Sudokazo: configuración igual que la del Trucazo (aplicada el 2026-12-09).
-- Solo agrega cosas: no borra ni cambia datos, y el Trucazo sigue funcionando igual.

-- Bio, redes y perfil privado propios (separados de los del Truco)
alter table public.profiles
  add column if not exists sudoku_bio text check (sudoku_bio is null or char_length(sudoku_bio) <= 160),
  add column if not exists sudoku_links jsonb not null default '{}'::jsonb,
  add column if not exists sudoku_private boolean not null default false;

-- Reportes y contacto: los del Sudokazo van a las mismas tablas, marcados con el juego
alter table public.truco_reports add column if not exists game text not null default 'truco' check (game in ('truco', 'sudokazo'));
alter table public.truco_contact add column if not exists game text not null default 'truco' check (game in ('truco', 'sudokazo'));

-- Contacto desde el Sudokazo: igual que truco_send_contact (que no se toca), marcado con el juego
create or replace function public.sudokazo_send_contact(p_first text, p_last text, p_email text, p_message text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  f text := btrim(coalesce(p_first, ''));
  l text := btrim(coalesce(p_last, ''));
  e text := lower(btrim(coalesce(p_email, '')));
  m text := btrim(coalesce(p_message, ''));
begin
  if f = '' or l = '' then raise exception 'Escribí tu nombre y tu apellido.'; end if;
  if length(f) > 40 or length(l) > 40 then raise exception 'Nombre y apellido: hasta 40 caracteres cada uno.'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 120 then raise exception 'Ese mail no parece válido.'; end if;
  if length(m) < 5 then raise exception 'Escribí tu mensaje.'; end if;
  if length(m) > 2000 then raise exception 'El mensaje puede tener hasta 2000 caracteres.'; end if;
  if (select count(*) from truco_contact where lower(email) = e and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'Ya nos mandaste varios mensajes. Probá de nuevo en un rato.';
  end if;
  if (select count(*) from truco_contact where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Recibimos muchos mensajes. Probá de nuevo en un rato.';
  end if;
  insert into truco_contact (user_id, first_name, last_name, email, message, game) values (auth.uid(), f, l, e, m, 'sudokazo');
end;
$function$;
grant execute on function public.sudokazo_send_contact(text, text, text, text) to anon, authenticated;
