-- Verificação manual das RPCs. Rode no SQL Editor do Supabase depois de aplicar a migration.
-- Tudo roda dentro de uma transação que é desfeita no final: nada fica gravado.
-- Sucesso = a última linha mostra "todas as verificações passaram".

begin;

do $$
declare
  r record;
begin
  -- 1. Envio válido retorna id e posição 1 num nível vazio de teste.
  select * into r from public.submit_score('Teste RPC', 'avancado', 40, 1, 10000);
  if r.score_id is null or r.score_rank < 1 then
    raise exception 'FALHOU: envio válido não retornou id/posição';
  end if;

  -- 2. Pontuação acima do máximo do nível é rejeitada.
  begin
    perform public.submit_score('Teste RPC', 'iniciante', 151, 10, 10000);
    raise exception 'FALHOU: aceitou score acima do máximo';
  exception when sqlstate 'P0422' then null;
  end;

  -- 3. Pontuação incoerente com os acertos é rejeitada (2 acertos não somam 100 no avançado).
  begin
    perform public.submit_score('Teste RPC', 'avancado', 100, 2, 10000);
    raise exception 'FALHOU: aceitou score incoerente com acertos';
  exception when sqlstate 'P0422' then null;
  end;

  -- 4. Nível inexistente é rejeitado.
  begin
    perform public.submit_score('Teste RPC', 'expert', 10, 1, 10000);
    raise exception 'FALHOU: aceitou nível inválido';
  exception when sqlstate 'P0422' then null;
  end;

  -- 5. Apelido inválido é rejeitado.
  begin
    perform public.submit_score('<script>', 'avancado', 40, 1, 10000);
    raise exception 'FALHOU: aceitou apelido inválido';
  exception when sqlstate 'P0422' then null;
  end;

  -- 6. Rate limit: o 6º envio em 10 minutos com o mesmo apelido é rejeitado
  --    (o envio 1 acima já conta como o primeiro).
  for i in 2..5 loop
    perform public.submit_score('Teste RPC', 'avancado', 40, 1, 10000);
  end loop;
  begin
    perform public.submit_score('teste rpc', 'avancado', 40, 1, 10000);
    raise exception 'FALHOU: rate limit não aplicado';
  exception when sqlstate 'P0429' then null;
  end;

  -- 7. get_leaderboard ordena por pontuação desc, tempo asc.
  perform public.submit_score('Outro Teste', 'avancado', 45, 1, 5000);
  select * into r from public.get_leaderboard('avancado', 1);
  if r.nickname <> 'Outro Teste' and r.score < 45 then
    raise exception 'FALHOU: ordenação do ranking';
  end if;

  -- 8. Pontuação incompatível com o tempo: 450 no avançado exige responder quase na hora;
  --    com 150 s de jogo o máximo possível é 380.
  begin
    perform public.submit_score('Tempo Teste', 'avancado', 450, 10, 150000);
    raise exception 'FALHOU: aceitou pontuação incompatível com o tempo';
  exception when sqlstate 'P0422' then null;
  end;
  perform public.submit_score('Tempo Teste', 'avancado', 380, 10, 150000);

  -- 9. Tempo total abaixo de 5 s é rejeitado.
  begin
    perform public.submit_score('Tempo Teste', 'avancado', 40, 1, 4999);
    raise exception 'FALHOU: aceitou tempo total abaixo de 5 s';
  exception when sqlstate 'P0422' then null;
  end;

  -- 10. Palavrões da lista do cliente também são bloqueados no servidor.
  if not public.nickname_is_blocked('Puta Dev') or not public.nickname_is_blocked('p_0_r_r_a')
     or not public.nickname_is_blocked('Hitler') or public.nickname_is_blocked('Computador') then
    raise exception 'FALHOU: filtro de apelidos diferente do cliente';
  end if;

  -- 11. Apelido com acento decomposto (e + U+0301) é aceito e gravado em NFC.
  select * into r from public.submit_score('Jos' || 'e' || U&'\0301', 'avancado', 40, 1, 10000);
  if (select nickname from public.scores where id = r.score_id) <> U&'Jos\00E9' then
    raise exception 'FALHOU: apelido não foi normalizado para NFC';
  end if;

  -- 12. Limite global: no máximo 30 envios por minuto, mesmo trocando de apelido.
  begin
    for i in 1..31 loop
      perform public.submit_score('Global ' || i, 'iniciante', 10, 1, 10000);
    end loop;
    raise exception 'FALHOU: limite global de envios não aplicado';
  exception when sqlstate 'P0429' then null;
  end;

  -- 13. Privilégios do visitante (o SQL Editor roda como administrador, então os testes acima
  --     não pegariam isso): anon lê a tabela e executa as RPCs, mas não escreve direto.
  if not has_table_privilege('anon', 'public.scores', 'SELECT') then
    raise exception 'FALHOU: anon sem SELECT em scores (o ranking não carrega)';
  end if;
  if has_table_privilege('anon', 'public.scores', 'INSERT')
     or has_table_privilege('anon', 'public.scores', 'UPDATE')
     or has_table_privilege('anon', 'public.scores', 'DELETE') then
    raise exception 'FALHOU: anon pode escrever direto em scores';
  end if;
  if not has_function_privilege('anon', 'public.get_leaderboard(text, int)', 'EXECUTE')
     or not has_function_privilege('anon', 'public.submit_score(text, text, int, int, int)', 'EXECUTE') then
    raise exception 'FALHOU: anon não pode executar as RPCs do ranking';
  end if;
  if has_function_privilege('anon', 'public.nickname_is_blocked(text)', 'EXECUTE') then
    raise exception 'FALHOU: nickname_is_blocked não deveria ser pública';
  end if;

  raise notice 'todas as verificações passaram';
end;
$$;

select 'todas as verificações passaram' as resultado;

rollback;
