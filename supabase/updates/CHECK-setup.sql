-- Is everything set up? Every row should say true.
select 'Bible log versions' as item, exists(select 1 from information_schema.columns where table_schema='public' and table_name='bible_reads' and column_name='version') as ok
union all select 'Bible sharing', exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='share_bible')
union all select 'notes table', to_regclass('public.encouragements') is not null
union all select 'workout notes', exists(select 1 from information_schema.columns where table_schema='public' and table_name='encouragements' and column_name='topic')
union all select 'help requests table', to_regclass('public.feedback') is not null
union all select 'screenshot storage', exists(select 1 from storage.buckets where id='feedback')
union all select 'you are the app owner', exists(select 1 from public.app_admins)
union all select 'notification center', to_regclass('public.notifications') is not null
union all select 'webhook: encouragements', exists(select 1 from information_schema.triggers where event_object_schema='public' and event_object_table='encouragements')
union all select 'webhook: feedback', exists(select 1 from information_schema.triggers where event_object_schema='public' and event_object_table='feedback')
union all select 'webhook: notifications', exists(select 1 from information_schema.triggers where event_object_schema='public' and event_object_table='notifications')
union all select 'food ingredient warnings', exists(select 1 from information_schema.columns where table_schema='public' and table_name='foods' and column_name='ingredients')
union all select 'keys on all devices', to_regclass('public.private_settings') is not null;
