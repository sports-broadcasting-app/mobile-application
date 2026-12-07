import { getNickname, nicknameTitle } from './nicknames';

describe('nicknames', () => {
  it('finds clubs by the name the app shows, accents and case aside', () => {
    expect(getNickname('Flamengo')).toEqual({ name: 'Mengão', article: 'do' });
    expect(getNickname('Atlético-MG')?.name).toBe('Galo');
    expect(getNickname('São Paulo')?.name).toBe('Tricolor');
    expect(getNickname('Goiás')?.name).toBe('Esmeraldino');
    expect(getNickname('Internazionale')).toEqual({
      name: 'Inter',
      article: 'da',
    });
    // The Inter of Porto Alegre is not the one of Milan.
    expect(getNickname('Internacional')?.name).toBe('Colorado');
    expect(getNickname('Getafe')).toBeNull();
  });

  it('gives a game always the same title, with the right article', () => {
    const chape = { name: 'Chape', article: 'da' as const };
    const titles = ['1', '2', '3', '4', '5', '6'].map((id) =>
      nicknameTitle(chape, id, 30),
    );
    expect(nicknameTitle(chape, '1', 30)).toBe(titles[0]);
    // Several variants across games.
    expect(new Set(titles).size).toBeGreaterThan(1);
    for (const title of titles) {
      expect(title).toMatch(
        /^(Vai começar o jogo da Chape!|Daqui a 30 min tem Chape!|Prepara o sofá: jogo da Chape!|Bora, Chape! Falta meia hora\.)$/,
      );
    }
  });
});
