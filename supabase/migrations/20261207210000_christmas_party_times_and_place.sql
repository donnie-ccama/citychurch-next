-- The 2026 Christmas parties open at 6:00 PM with dinner at 6:30 PM, in the cafe.
UPDATE public.christmas_banquets AS banquet
SET doors_open = time '18:00',
    dinner_at = time '18:30'
FROM public.christmas_events AS event
WHERE banquet.event_id = event.id
  AND event.slug = 'christmas-2026';

UPDATE public.christmas_events
SET title = 'Citychurch Christmas Party',
    location = 'Citychurch’s Cafe, 205 S. Polk St'
WHERE slug = 'christmas-2026';
