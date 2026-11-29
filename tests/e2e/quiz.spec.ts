import { expect, test } from '@playwright/test';
import { currentAnswer, mockSupabase, playAll, seedRow, startGame } from './helpers';

/*
 * E2E num navegador real, contra o build de produção (vite build + preview). O Supabase é
 * falso (tests/e2e/helpers.ts): as chamadas do supabase-js são interceptadas, então o que se
 * testa aqui é o app de verdade — cliente, rotas, teclado, timer e tratamento de erros.
 */

test.describe('partida', () => {
  test('partida completa só com o teclado, resultado e revisão com filtro', async ({ page }) => {
    await mockSupabase(page);
    await startGame(page, { level: 'misto' });
    await playAll(page, { wrong: [3, 7, 9] });

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Mandou bem! Continue praticando.',
    );
    await expect(page.getByText('7/10')).toBeVisible();
    await expect(page.getByText('70%')).toBeVisible();

    await page.getByRole('link', { name: 'Ver revisão' }).click();
    await expect(page.getByText('Mostrando 10 de 10 perguntas.')).toBeVisible();
    await page.getByRole('button', { name: 'Só os erros' }).click();
    await expect(page.getByText('Mostrando 3 de 10 perguntas.')).toBeVisible();
    await expect(page.getByRole('listitem')).toHaveCount(3);
  });

  test('esgota o tempo da pergunta após 30 s, mesmo sem interação', async ({ page }) => {
    await mockSupabase(page);
    await startGame(page);
    await page.clock.fastForward(31_000);

    await expect(page.getByRole('heading', { level: 3 })).toContainText('Tempo esgotado');
    await expect(page.getByRole('button', { name: /^Verdadeiro/ })).toBeDisabled();
    // Responder depois não muda o resultado.
    await page.keyboard.press((await currentAnswer(page)) ? 'v' : 'f');
    await expect(page.getByRole('heading', { level: 3 })).toContainText('Tempo esgotado');
  });

  test('o timer continua correndo com a aba em segundo plano', async ({ page }) => {
    await mockSupabase(page);
    await startGame(page);
    // Simula a aba oculta: o app não pode pausar em visibilitychange.
    await page.evaluate(`
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    `);
    await page.clock.fastForward(31_000);
    await expect(page.getByRole('heading', { level: 3 })).toContainText('Tempo esgotado');
  });
});

test.describe('ranking (Supabase simulado)', () => {
  test('envia a pontuação pela RPC e destaca o jogador no ranking', async ({ page }) => {
    const supabase = await mockSupabase(page, [
      seedRow({
        nickname: 'Bia',
        level: 'avancado',
        score: 450,
        correct: 10,
        total_time_ms: 6_000,
      }),
    ]);
    await startGame(page, { nickname: '  Ana   E2E ' });
    await playAll(page);

    await page.getByRole('button', { name: 'Enviar ao ranking' }).click();
    await expect(page.getByText('#2')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enviar ao ranking' })).toHaveCount(0);

    expect(supabase.submissions).toHaveLength(1);
    expect(supabase.submissions[0]).toMatchObject({
      p_nickname: 'Ana E2E',
      p_level: 'avancado',
      p_correct: 10,
    });
    // ~2 s por resposta: 20 s no total e 30 + round(15 × 28/30) = 44 pontos por pergunta.
    expect(supabase.submissions[0]?.p_total_time_ms).toBeGreaterThanOrEqual(20_000);
    expect(supabase.submissions[0]?.p_score).toBe(440);

    await page.getByRole('link', { name: 'Ver ranking' }).click();
    await expect(page.getByRole('tab', { name: 'Avançado' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const rows = page.getByRole('listitem');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('Bia');
    await expect(rows.nth(1)).toContainText('(você)');
    await expect(rows.nth(1)).toHaveAttribute('aria-current', 'true');
  });

  test('com o Supabase fora do ar, o quiz funciona e o envio pode ser repetido', async ({
    page,
  }) => {
    const supabase = await mockSupabase(page);
    supabase.setMode('down');
    await startGame(page, { level: 'iniciante' });
    await playAll(page);

    await page.getByRole('button', { name: 'Enviar ao ranking' }).click();
    await expect(page.getByRole('alert')).toContainText('Não foi possível conectar ao ranking');

    supabase.setMode('ok');
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByText('#1')).toBeVisible();
  });

  test('mostra a mensagem de limite de envios (P0429)', async ({ page }) => {
    const supabase = await mockSupabase(page);
    supabase.setMode('rate_limited');
    await startGame(page, { level: 'intermediario' });
    await playAll(page);

    await page.getByRole('button', { name: 'Enviar ao ranking' }).click();
    await expect(page.getByRole('alert')).toContainText('Muitos envios ao ranking agora');
  });

  test('tela de ranking: erro amigável, nova tentativa e troca de aba pelo teclado', async ({
    page,
  }) => {
    const supabase = await mockSupabase(page, [
      seedRow({ nickname: 'Caio', level: 'misto', score: 200 }),
    ]);
    supabase.setMode('down');
    await page.goto('/ranking?nivel=iniciante');
    await expect(page.getByRole('alert')).toContainText('Não foi possível conectar ao ranking');

    supabase.setMode('ok');
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByText(/Ninguém enviou pontuação/)).toBeVisible();

    await page.getByRole('tab', { name: 'Iniciante' }).focus();
    await page.keyboard.press('End');
    await expect(page).toHaveURL(/nivel=misto/);
    await expect(page.getByRole('tab', { name: 'Misto' })).toBeFocused();
    await expect(page.getByRole('listitem')).toContainText('Caio');
  });
});

test.describe('navegação e tema', () => {
  test('rotas profundas funcionam ao recarregar e /quiz sem partida volta à home', async ({
    page,
  }) => {
    await mockSupabase(page);
    await page.goto('/ranking?nivel=avancado');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Ranking' })).toBeVisible();

    await page.goto('/quiz');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByLabel('Seu apelido')).toBeVisible();
  });

  test('tema escuro do sistema é aplicado antes do React e a escolha persiste', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/dark/);

    // Sistema → Claro
    await page.getByRole('button', { name: /^Tema: Sistema/ }).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    await expect(page.getByRole('button', { name: /^Tema: Claro/ })).toBeVisible();
  });
});
