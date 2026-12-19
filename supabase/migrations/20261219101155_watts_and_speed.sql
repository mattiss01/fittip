-- Watts and speed (owner, 19 Dec 2026).
--
-- A ride on a spinning bike or a trainer is measured in watts and time, and
-- riding reads in km/h, not min/km: a 60 min, 30 km ride was stored as
-- 2:00 per km. Two additions, both optional, both only widening what is
-- accepted, so no stored row changes and every check constraint that asks
-- this function stays satisfied:
--
-- * `watts` (whole, 1 to 3000) on `duration_intensity` and on
--   `time_distance_pace`: the target when planned, the average when logged.
--   Beside an optional intensity rather than a sixth mode.
-- * `speed` (above 0, at most 1000) with `speed_unit` ('km/h' or 'mph') on
--   `time_distance_pace`, both or neither, and never together with a pace:
--   the third field is one or the other, stored as typed, never converted.
--
-- Watts alone is not a time-distance-pace measurement: one of time, distance,
-- pace or speed is still required. Intervals stay without watts (owner).
--
-- Re-issued from its definition in 20261021131612_measurement_categories.sql
-- with only those two branches changed. `create or replace` keeps its owner
-- and grants.

create or replace function public.is_valid_training_measurement(
  p_mode text,
  p_value jsonb
)
returns boolean
language plpgsql
immutable
security invoker
set search_path = ''
as $$
declare
  v_first numeric;
  v_second numeric;
  v_third numeric;
  v_group jsonb;
  v_loaded boolean;
  v_measured boolean;
begin
  if p_value is null then
    return true;
  end if;

  if jsonb_typeof(p_value) is distinct from 'object'
    or octet_length(p_value::text) > 4096 then
    return false;
  end if;

  if p_mode = 'unmeasured' then
    return false;
  end if;

  if p_mode = 'sets_reps_load' then
    -- Grouped: each block is sets × reps or sets × seconds, either with a
    -- weight. Reps and seconds are two answers to one question, so a block
    -- carries at most one of them.
    if p_value ? 'groups' then
      if p_value - array['groups', 'load_unit'] <> '{}'::jsonb
        or jsonb_typeof(p_value -> 'groups') is distinct from 'array'
        or jsonb_array_length(p_value -> 'groups') not between 1 and 20 then
        return false;
      end if;

      v_loaded := false;
      for v_group in
        select value from jsonb_array_elements(p_value -> 'groups')
      loop
        if jsonb_typeof(v_group) is distinct from 'object'
          or v_group - array['sets', 'reps', 'seconds', 'load'] <> '{}'::jsonb
          or not (
            v_group ? 'sets' or v_group ? 'reps' or v_group ? 'seconds'
            or v_group ? 'load'
          )
          or (v_group ? 'reps' and v_group ? 'seconds') then
          return false;
        end if;

        if v_group ? 'sets' then
          if jsonb_typeof(v_group -> 'sets') is distinct from 'number' then
            return false;
          end if;
          v_first := (v_group ->> 'sets')::numeric;
          if v_first <> trunc(v_first) or v_first not between 1 and 100 then
            return false;
          end if;
        end if;

        if v_group ? 'reps' then
          if jsonb_typeof(v_group -> 'reps') is distinct from 'number' then
            return false;
          end if;
          v_second := (v_group ->> 'reps')::numeric;
          if v_second <> trunc(v_second) or v_second not between 1 and 10000 then
            return false;
          end if;
        end if;

        if v_group ? 'seconds' then
          if jsonb_typeof(v_group -> 'seconds') is distinct from 'number' then
            return false;
          end if;
          v_second := (v_group ->> 'seconds')::numeric;
          if v_second <> trunc(v_second) or v_second not between 1 and 86400 then
            return false;
          end if;
        end if;

        if v_group ? 'load' then
          if jsonb_typeof(v_group -> 'load') is distinct from 'number' then
            return false;
          end if;
          v_third := (v_group ->> 'load')::numeric;
          if v_third < 0 or v_third > 100000 then
            return false;
          end if;
          v_loaded := true;
        end if;
      end loop;

      -- The presence test first: absent, the comparison is NULL, and a check
      -- constraint passes a NULL (A2c).
      if v_loaded then
        return p_value ? 'load_unit'
          and jsonb_typeof(p_value -> 'load_unit') = 'string'
          and p_value ->> 'load_unit' in ('kg', 'lb');
      end if;
      return not (p_value ? 'load_unit');
    end if;

    -- The flat form nothing writes any more, readable for good (A2c).
    if p_value - array['sets', 'reps', 'load', 'load_unit'] <> '{}'::jsonb
      or jsonb_typeof(p_value -> 'sets') is distinct from 'number'
      or jsonb_typeof(p_value -> 'reps') is distinct from 'number'
      or (
        p_value ? 'load'
        and jsonb_typeof(p_value -> 'load') is distinct from 'number'
      )
      or (
        p_value ? 'load'
        and jsonb_typeof(p_value -> 'load_unit') is distinct from 'string'
      )
      or (
        not (p_value ? 'load')
        and p_value ? 'load_unit'
      ) then
      return false;
    end if;

    v_first := (p_value ->> 'sets')::numeric;
    v_second := (p_value ->> 'reps')::numeric;
    if v_first <> trunc(v_first) or v_first not between 1 and 100
      or v_second <> trunc(v_second) or v_second not between 1 and 10000 then
      return false;
    end if;

    if p_value ? 'load' then
      v_third := (p_value ->> 'load')::numeric;
      if v_third < 0 or v_third > 100000
        or p_value ->> 'load_unit' not in ('kg', 'lb') then
        return false;
      end if;
    end if;

    return true;
  end if;

  if p_mode = 'intervals' then
    -- Blocks of repeats, each of a distance or a time (or both: 400 m in
    -- 90 s), with rest between. The distance unit sits once at the top, as
    -- the load unit does, and is there exactly when a block has a distance.
    if p_value - array['blocks', 'distance_unit'] <> '{}'::jsonb
      or jsonb_typeof(p_value -> 'blocks') is distinct from 'array'
      or jsonb_array_length(p_value -> 'blocks') not between 1 and 20 then
      return false;
    end if;

    v_measured := false;
    for v_group in
      select value from jsonb_array_elements(p_value -> 'blocks')
    loop
      if jsonb_typeof(v_group) is distinct from 'object'
        or v_group - array['repeats', 'distance', 'seconds', 'rest_seconds']
          <> '{}'::jsonb
        or jsonb_typeof(v_group -> 'repeats') is distinct from 'number'
        or not (v_group ? 'distance' or v_group ? 'seconds') then
        return false;
      end if;

      v_first := (v_group ->> 'repeats')::numeric;
      if v_first <> trunc(v_first) or v_first not between 1 and 100 then
        return false;
      end if;

      if v_group ? 'distance' then
        if jsonb_typeof(v_group -> 'distance') is distinct from 'number' then
          return false;
        end if;
        v_second := (v_group ->> 'distance')::numeric;
        if v_second <= 0 or v_second > 1000000 then
          return false;
        end if;
        v_measured := true;
      end if;

      if v_group ? 'seconds' then
        if jsonb_typeof(v_group -> 'seconds') is distinct from 'number' then
          return false;
        end if;
        v_third := (v_group ->> 'seconds')::numeric;
        if v_third <> trunc(v_third) or v_third not between 1 and 86400 then
          return false;
        end if;
      end if;

      if v_group ? 'rest_seconds' then
        if jsonb_typeof(v_group -> 'rest_seconds') is distinct from 'number' then
          return false;
        end if;
        v_third := (v_group ->> 'rest_seconds')::numeric;
        if v_third <> trunc(v_third) or v_third not between 0 and 3600 then
          return false;
        end if;
      end if;
    end loop;

    if v_measured then
      return p_value ? 'distance_unit'
        and jsonb_typeof(p_value -> 'distance_unit') = 'string'
        and p_value ->> 'distance_unit' in ('m', 'km', 'mi', 'yd');
    end if;
    return not (p_value ? 'distance_unit');
  end if;

  if p_mode = 'time_distance_pace' then
    if p_value - array[
      'duration_seconds',
      'distance',
      'distance_unit',
      'pace_seconds_per_unit',
      'pace_unit',
      'speed',
      'speed_unit',
      'watts'
    ] <> '{}'::jsonb
      or not (
        p_value ? 'duration_seconds'
        or p_value ? 'distance'
        or p_value ? 'pace_seconds_per_unit'
        or p_value ? 'speed'
      ) then
      return false;
    end if;

    -- The third field is a pace or a speed, never both.
    if (p_value ? 'pace_seconds_per_unit' or p_value ? 'pace_unit')
      and (p_value ? 'speed' or p_value ? 'speed_unit') then
      return false;
    end if;

    if p_value ? 'speed' then
      if jsonb_typeof(p_value -> 'speed') is distinct from 'number'
        or jsonb_typeof(p_value -> 'speed_unit') is distinct from 'string' then
        return false;
      end if;
      v_first := (p_value ->> 'speed')::numeric;
      if v_first <= 0 or v_first > 1000
        or p_value ->> 'speed_unit' not in ('km/h', 'mph') then
        return false;
      end if;
    elsif p_value ? 'speed_unit' then
      return false;
    end if;

    if p_value ? 'watts' then
      if jsonb_typeof(p_value -> 'watts') is distinct from 'number' then
        return false;
      end if;
      v_first := (p_value ->> 'watts')::numeric;
      if v_first <> trunc(v_first) or v_first not between 1 and 3000 then
        return false;
      end if;
    end if;

    if p_value ? 'duration_seconds' then
      if jsonb_typeof(p_value -> 'duration_seconds') is distinct from 'number' then
        return false;
      end if;
      v_first := (p_value ->> 'duration_seconds')::numeric;
      if v_first <= 0 or v_first > 604800 then
        return false;
      end if;
    end if;

    if p_value ? 'distance' then
      if jsonb_typeof(p_value -> 'distance') is distinct from 'number'
        or jsonb_typeof(p_value -> 'distance_unit') is distinct from 'string' then
        return false;
      end if;
      v_second := (p_value ->> 'distance')::numeric;
      if v_second <= 0 or v_second > 1000000
        or p_value ->> 'distance_unit' not in ('m', 'km', 'mi', 'yd') then
        return false;
      end if;
    elsif p_value ? 'distance_unit' then
      return false;
    end if;

    if p_value ? 'pace_seconds_per_unit' then
      if jsonb_typeof(p_value -> 'pace_seconds_per_unit') is distinct from 'number'
        or jsonb_typeof(p_value -> 'pace_unit') is distinct from 'string' then
        return false;
      end if;
      v_third := (p_value ->> 'pace_seconds_per_unit')::numeric;
      if v_third <= 0 or v_third > 86400
        or p_value ->> 'pace_unit' not in (
          'sec/km',
          'sec/mi',
          'sec/100m',
          'sec/100yd'
        ) then
        return false;
      end if;
    elsif p_value ? 'pace_unit' then
      return false;
    end if;

    return true;
  end if;

  if p_mode = 'duration_intensity' then
    if p_value - array[
      'duration_minutes',
      'intensity',
      'perceived_effort',
      'watts'
    ] <> '{}'::jsonb
      or jsonb_typeof(p_value -> 'duration_minutes') is distinct from 'number' then
      return false;
    end if;

    v_first := (p_value ->> 'duration_minutes')::numeric;
    if v_first <= 0 or v_first > 10080 then
      return false;
    end if;

    if p_value ? 'intensity' and (
      jsonb_typeof(p_value -> 'intensity') is distinct from 'string'
      or p_value ->> 'intensity' not in ('easy', 'moderate', 'hard', 'very_hard')
    ) then
      return false;
    end if;

    if p_value ? 'perceived_effort' then
      if jsonb_typeof(p_value -> 'perceived_effort') is distinct from 'number' then
        return false;
      end if;
      v_second := (p_value ->> 'perceived_effort')::numeric;
      if v_second <> trunc(v_second) or v_second not between 1 and 10 then
        return false;
      end if;
    end if;

    if p_value ? 'watts' then
      if jsonb_typeof(p_value -> 'watts') is distinct from 'number' then
        return false;
      end if;
      v_third := (p_value ->> 'watts')::numeric;
      if v_third <> trunc(v_third) or v_third not between 1 and 3000 then
        return false;
      end if;
    end if;

    return true;
  end if;

  -- Repetitions and Custom are gone (ADR-038); an unknown mode is refused.
  return false;
exception
  when others then
    return false;
end;
$$;
