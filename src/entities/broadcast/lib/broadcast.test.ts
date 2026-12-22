import { getChannelUrl, openingLabel } from './broadcast';

describe('getChannelUrl', () => {
  it('maps the Superliga channels', () => {
    expect(getChannelUrl('GE TV')).toContain('youtube.com');
    expect(getChannelUrl('SporTV 2')).toContain('globoplay');
  });

  it('maps the Brasileirão channels', () => {
    expect(getChannelUrl('Premiere')).toContain('globoplay');
    expect(getChannelUrl('TV Globo')).toContain('globoplay');
    expect(getChannelUrl('Prime Video')).toContain('primevideo');
    expect(getChannelUrl('CazéTV')).toContain('youtube.com/@CazeTV');
    expect(getChannelUrl('SportyNet')).toContain(
      'youtube.com/@SportyNetBrasil',
    );
    expect(getChannelUrl('HBO Max')).toContain('hbomax.com');
    expect(getChannelUrl('TNT')).toContain('hbomax.com');
    expect(getChannelUrl('Record')).toContain('playplus');
  });

  it('maps the federations’ YouTube channels of the cups', () => {
    expect(getChannelUrl('CBF TV')).toBe('https://www.youtube.com/@brasil');
    expect(getChannelUrl('FPF TV')).toBe(
      'https://www.youtube.com/@federacaopr',
    );
  });

  it('maps the NFL channels', () => {
    expect(getChannelUrl('Disney+')).toContain('disneyplus.com');
    expect(getChannelUrl('ESPN')).toContain('disneyplus.com');
    expect(getChannelUrl('Netflix')).toContain('netflix.com');
    expect(getChannelUrl('NFL Game Pass')).toContain('dazn.com');
  });

  it('maps the NBA channels', () => {
    expect(getChannelUrl('NBA League Pass')).toBe(
      'https://www.nba.com/league-pass',
    );
  });

  it('has no link for an unknown channel', () => {
    expect(getChannelUrl('Canal X')).toBeNull();
  });
});

describe('openingLabel', () => {
  it('names the app that opens, with its article', () => {
    expect(openingLabel('SporTV 2')).toBe('Abrindo o Globoplay…');
    expect(openingLabel('CazéTV')).toBe('Abrindo o YouTube…');
    expect(openingLabel('Netflix')).toBe('Abrindo a Netflix…');
    expect(openingLabel('TNT')).toBe('Abrindo a HBO Max…');
    expect(openingLabel('NBA League Pass')).toBe('Abrindo o NBA League Pass…');
  });

  it('falls back to the channel name', () => {
    expect(openingLabel('Canal X')).toBe('Abrindo Canal X…');
  });
});
