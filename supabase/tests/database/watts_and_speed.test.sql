-- Watts and speed (owner, 19 Dec 2026).
--
-- Proved against the real function: watts, whole and 1 to 3000, on duration
-- and intensity and on time, distance and pace; speed with its unit in place
-- of a pace, never beside one; and watts never a measurement on its own. The
-- last assertion reads a table's check constraint, to show the tables still
-- ask this function and so take the widened shapes.

begin;

create extension if not exists pgtap with schema extensions;

select plan(22);

-- Duration and intensity -----------------------------------------------------------------

select ok(
  public.is_valid_training_measurement('duration_intensity',
    '{"duration_minutes":45,"watts":180}'),
  'a spin class: minutes and watts, no intensity'
);
select ok(
  public.is_valid_training_measurement('duration_intensity',
    '{"duration_minutes":45,"intensity":"hard","watts":180}'),
  'watts beside an intensity'
);
select ok(
  not public.is_valid_training_measurement('duration_intensity',
    '{"watts":180}'),
  'watts without minutes is not a duration'
);
select ok(
  not public.is_valid_training_measurement('duration_intensity',
    '{"duration_minutes":45,"watts":180.5}'),
  'watts are whole'
);
select ok(
  not public.is_valid_training_measurement('duration_intensity',
    '{"duration_minutes":45,"watts":0}'),
  'watts start at one'
);
select ok(
  not public.is_valid_training_measurement('duration_intensity',
    '{"duration_minutes":45,"watts":3001}'),
  'watts stop at 3000'
);
select ok(
  not public.is_valid_training_measurement('duration_intensity',
    '{"duration_minutes":45,"watts":"180"}'),
  'watts are a number, not text'
);

-- Time, distance and speed --------------------------------------------------------------

select ok(
  public.is_valid_training_measurement('time_distance_pace',
    '{"duration_seconds":3600,"distance":30,"distance_unit":"km","speed":30,"speed_unit":"km/h","watts":200}'),
  'a ride: time, distance, speed and watts'
);
select ok(
  public.is_valid_training_measurement('time_distance_pace',
    '{"duration_seconds":3600,"speed":28.5,"speed_unit":"km/h"}'),
  'a target speed with a decimal'
);
select ok(
  public.is_valid_training_measurement('time_distance_pace',
    '{"speed":18,"speed_unit":"mph"}'),
  'a speed alone, in miles an hour'
);
select ok(
  public.is_valid_training_measurement('time_distance_pace',
    '{"duration_seconds":1800,"distance":5,"distance_unit":"km","pace_seconds_per_unit":360,"pace_unit":"sec/km","watts":250}'),
  'a run with pace still reads, watts beside it'
);
select ok(
  not public.is_valid_training_measurement('time_distance_pace',
    '{"duration_seconds":3600,"speed":30,"speed_unit":"km/h","pace_seconds_per_unit":120,"pace_unit":"sec/km"}'),
  'a pace and a speed never together'
);
select ok(
  not public.is_valid_training_measurement('time_distance_pace',
    '{"duration_seconds":3600,"speed":30,"pace_unit":"sec/km"}'),
  'a speed with a pace unit is refused'
);
select ok(
  not public.is_valid_training_measurement('time_distance_pace',
    '{"duration_seconds":3600,"speed":30}'),
  'a speed needs its unit'
);
select ok(
  not public.is_valid_training_measurement('time_distance_pace',
    '{"duration_seconds":3600,"speed_unit":"km/h"}'),
  'a speed unit needs a speed'
);
select ok(
  not public.is_valid_training_measurement('time_distance_pace',
    '{"speed":30,"speed_unit":"m/s"}'),
  'only km/h and mph'
);
select ok(
  not public.is_valid_training_measurement('time_distance_pace',
    '{"speed":0,"speed_unit":"km/h"}'),
  'a speed above zero'
);
select ok(
  not public.is_valid_training_measurement('time_distance_pace',
    '{"speed":1001,"speed_unit":"km/h"}'),
  'a speed at most 1000'
);
select ok(
  not public.is_valid_training_measurement('time_distance_pace',
    '{"watts":200}'),
  'watts alone are not a time, distance or speed'
);
select ok(
  not public.is_valid_training_measurement('time_distance_pace',
    '{"duration_seconds":3600,"watts":199.5}'),
  'watts are whole here too'
);

-- Intervals stay as they were ------------------------------------------------------------

select ok(
  not public.is_valid_training_measurement('intervals',
    '{"blocks":[{"repeats":5,"seconds":240,"watts":250}]}'),
  'intervals carry no watts (owner)'
);

-- Through a real check constraint --------------------------------------------------------

select ok(
  pg_catalog.pg_get_constraintdef(c.oid) like '%is_valid_training_measurement%',
  'personal_activities still checks its target with the widened function'
)
from pg_catalog.pg_constraint c
where c.conrelid = 'public.personal_activities'::regclass
  and pg_catalog.pg_get_constraintdef(c.oid) like '%is_valid_training_measurement%'
limit 1;

select * from finish();

rollback;
