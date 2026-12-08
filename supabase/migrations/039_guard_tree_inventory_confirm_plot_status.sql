create function public.guard_tree_inventory_confirm_plot_status()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_plot_status text;
begin
  -- Keep the plot status stable until the confirm transaction commits.
  select plot.status
  into v_plot_status
  from public.plots plot
  where plot.id = new.plot_id
    and plot.orchard_id = new.orchard_id
  for share;

  if v_plot_status = 'archived' then
    raise exception 'TREE_INVENTORY_PLOT_ARCHIVED'
      using errcode = '22023';
  end if;

  return new;
end;
$$;

revoke execute on function public.guard_tree_inventory_confirm_plot_status() from public;

create trigger guard_tree_inventory_confirm_plot_status_before_write
before update of status on public.inventory_imports
for each row
when (new.status = 'confirmed' and old.status is distinct from new.status)
execute function public.guard_tree_inventory_confirm_plot_status();
