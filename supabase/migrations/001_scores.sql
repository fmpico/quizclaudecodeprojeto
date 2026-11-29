-- Ranking global do Quiz Claude Code (PRD §9.5).
-- Leitura pública; escrita SOMENTE pela RPC submit_score (security definer), que valida
-- plausibilidade, aplica rate limit e sanitiza o apelido. Os limites espelham
-- src/domain/leaderboard.ts (validateSubmission) e o filtro de apelidos espelha
-- src/domain/nickname.ts — mantenha os três em sincronia (tests/unit/sqlSync.test.ts ajuda).

create table if not exists public.scores (
  id            uuid primary key default gen_random_uuid(),
  nickname      text not null check (char_length(nickname) between 3 and 20),
  level         text not null check (level in ('iniciante', 'intermediario', 'avancado', 'misto')),
  score         int  not null check (score >= 0 and score <= 450),
  correct       int  not null check (correct between 0 and 10),
  total_time_ms int  not null check (total_time_ms between 5000 and 300000),
  created_at    timestamptz not null default now()
);

create index if not exists scores_level_rank_idx
  on public.scores (level, score desc, total_time_ms asc, created_at asc);

create index if not exists scores_nickname_recent_idx
  on public.scores (lower(nickname), created_at desc);

create index if not exists scores_created_at_idx
  on public.scores (created_at desc);

alter table public.scores enable row level security;

drop policy if exists "scores: leitura pública" on public.scores;
create policy "scores: leitura pública"
  on public.scores for select
  to anon, authenticated
  using (true);

-- Leitura: além da policy, o papel precisa do privilégio de tabela. Projetos novos do Supabase
-- não concedem mais privilégios automáticos em tabelas novas, e get_leaderboard (security
-- invoker) lê a tabela como o papel do visitante.
grant select on public.scores to anon, authenticated;

-- Sem policies de insert/update/delete: com RLS ligada, escrita direta é negada.
revoke insert, update, delete, truncate on public.scores from anon, authenticated;

-- ---------------------------------------------------------------------------
-- nickname_is_blocked: mesmo filtro de containsProfanity (src/domain/nickname.ts).
-- Normaliza (minúsculas, sem acento, leet 0→o 1→i 3→e 4→a 5→s 7→t), quebra em tokens por
-- espaço/_/- e bloqueia token igual a uma palavra ou que começa com um prefixo; também testa
-- os tokens colados ("p_o_r_r_a" → "porra"). As listas são comparadas com as do cliente em
-- tests/unit/sqlSync.test.ts — altere as duas juntas.
-- ---------------------------------------------------------------------------
create or replace function public.nickname_is_blocked(p_nickname text)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  v_words    text[] := array['porra', 'merda', 'puta', 'puto', 'buceta', 'foder', 'fodase', 'viado', 'cuzao', 'piroca', 'cu', 'pau', 'cacete', 'bosta', 'fdp', 'pqp', 'vsf', 'fuck', 'shit', 'bitch', 'nazi', 'hitler'];
  v_prefixes text[] := array['caralh', 'arromb', 'fuck', 'putinh', 'vagabund'];
  v_norm     text;
  v_tokens   text[];
begin
  v_norm := translate(
    lower(normalize(coalesce(p_nickname, ''), NFC)),
    'àáâãäåèéêëìíîïòóôõöùúûüçñýÿ013457',
    'aaaaaaeeeeiiiiooooouuuucnyyoieast'
  );
  v_tokens := array_remove(regexp_split_to_array(v_norm, '[\s_-]+'), '');
  v_tokens := v_tokens || array_to_string(v_tokens, '');
  return exists (
    select 1
      from unnest(v_tokens) as t(token)
     where t.token = any (v_words)
        or exists (
             select 1 from unnest(v_prefixes) as p(prefix) where starts_with(t.token, p.prefix)
           )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- submit_score: valida e insere; retorna o id e a posição no ranking do nível.
-- Erros: P0422 = envio inválido; P0429 = rate limit.
-- ---------------------------------------------------------------------------
create or replace function public.submit_score(
  p_nickname      text,
  p_level         text,
  p_score         int,
  p_correct       int,
  p_total_time_ms int
)
returns table (score_id uuid, score_rank bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nickname      text;
  v_max_score     int;
  v_min_base      int;
  v_max_base      int;
  v_top_base_sum  int;
  v_time_left_sum numeric;
  v_recent        int;
  v_id            uuid;
  v_created_at    timestamptz;
begin
  -- Sanitiza: NFC (acento decomposto vira um caractere) + trim + espaços repetidos viram um.
  v_nickname := regexp_replace(btrim(normalize(coalesce(p_nickname, ''), NFC)), '\s+', ' ', 'g');

  if char_length(v_nickname) not between 3 and 20
     or v_nickname !~ '^[A-Za-z0-9 _À-ÖØ-öø-ÿ-]+$'
     or public.nickname_is_blocked(v_nickname) then
    raise exception 'apelido inválido' using errcode = 'P0422';
  end if;

  v_max_score := case p_level
    when 'iniciante' then 150
    when 'intermediario' then 300
    when 'avancado' then 450
    when 'misto' then 285 -- 4×15 + 3×30 + 3×45
  end;
  v_min_base := case p_level
    when 'iniciante' then 10 when 'intermediario' then 20 when 'avancado' then 30 when 'misto' then 10
  end;
  v_max_base := case p_level
    when 'iniciante' then 10 when 'intermediario' then 20 when 'avancado' then 30 when 'misto' then 30
  end;

  if v_max_score is null
     or p_score is null or p_correct is null or p_total_time_ms is null
     or p_correct not between 0 and 10
     or p_score < 0
     or p_score > v_max_score
     or p_score > p_correct * v_max_base * 1.5
     or p_score < p_correct * v_min_base
     or p_total_time_ms not between 5000 and 300000 then
    raise exception 'pontuação inválida' using errcode = 'P0422';
  end if;

  -- Coerência pontuação × tempo (mesma fórmula de maxScoreForTime em src/domain/leaderboard.ts):
  -- o tempo restante somado dos acertos é no máximo acertos×30s − max(0, tempo − erros×30s),
  -- e a pontuação não passa de somaDasMaioresBases(acertos) + baseMax×0,5×restante/30s
  -- + 0,5×acertos (arredondamento). No misto (3×30, 3×20, 4×10) as maiores bases vêm primeiro.
  v_top_base_sum := case p_level
    when 'misto' then case
      when p_correct <= 3 then 30 * p_correct
      when p_correct <= 6 then 90 + 20 * (p_correct - 3)
      else 150 + 10 * (p_correct - 6)
    end
    else p_correct * v_max_base
  end;
  v_time_left_sum := p_correct * 30000 - greatest(0, p_total_time_ms - (10 - p_correct) * 30000);
  if p_score > v_top_base_sum
               + v_max_base * 0.5 * v_time_left_sum / 30000.0
               + 0.5 * p_correct then
    raise exception 'pontuação incompatível com o tempo' using errcode = 'P0422';
  end if;

  -- Rate limit: no máximo 30 envios por minuto no total (impede inundar a tabela trocando de
  -- apelido) e 5 por apelido a cada 10 minutos. O advisory lock serializa os envios para que
  -- chamadas simultâneas não furem as contagens.
  perform pg_advisory_xact_lock(hashtext('ccquiz:submit_score'));
  select count(*) into v_recent
    from public.scores s
   where s.created_at > now() - interval '1 minute';
  if v_recent >= 30 then
    raise exception 'muitos envios, tente mais tarde' using errcode = 'P0429';
  end if;
  select count(*) into v_recent
    from public.scores s
   where lower(s.nickname) = lower(v_nickname)
     and s.created_at > now() - interval '10 minutes';
  if v_recent >= 5 then
    raise exception 'muitos envios, tente mais tarde' using errcode = 'P0429';
  end if;

  insert into public.scores as s (nickname, level, score, correct, total_time_ms)
  values (v_nickname, p_level, p_score, p_correct, p_total_time_ms)
  returning s.id, s.created_at into v_id, v_created_at;

  return query
    select v_id,
           (select count(*) + 1
              from public.scores s
             where s.level = p_level
               and s.id <> v_id
               and (s.score > p_score
                    or (s.score = p_score and s.total_time_ms < p_total_time_ms)
                    or (s.score = p_score and s.total_time_ms = p_total_time_ms
                        and s.created_at < v_created_at)));
end;
$$;

-- ---------------------------------------------------------------------------
-- get_leaderboard: top N de um nível (N entre 1 e 50).
-- ---------------------------------------------------------------------------
create or replace function public.get_leaderboard(p_level text, p_limit int default 10)
returns table (
  id            uuid,
  nickname      text,
  level         text,
  score         int,
  correct       int,
  total_time_ms int,
  created_at    timestamptz
)
language sql
stable
security invoker
set search_path = public
as $$
  select s.id, s.nickname, s.level, s.score, s.correct, s.total_time_ms, s.created_at
    from public.scores s
   where s.level = p_level
   order by s.score desc, s.total_time_ms asc, s.created_at asc
   limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

revoke execute on function public.nickname_is_blocked(text) from public, anon, authenticated;
revoke execute on function public.submit_score(text, text, int, int, int) from public;
revoke execute on function public.get_leaderboard(text, int) from public;
grant execute on function public.submit_score(text, text, int, int, int) to anon, authenticated;
grant execute on function public.get_leaderboard(text, int) to anon, authenticated;
