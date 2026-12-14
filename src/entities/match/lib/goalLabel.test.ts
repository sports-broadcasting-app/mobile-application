import { goalLabel } from './goalLabel';

describe('goalLabel', () => {
  it('names the score going up in each sport', () => {
    expect(goalLabel('futebol', 1)).toBe('GOL!');
    expect(goalLabel('futebol', 2)).toBe('2 GOLS!');
    expect(goalLabel('volei', 1)).toBe('SET!');
    expect(goalLabel('futebol-americano', 7)).toBe('TOUCHDOWN!');
    expect(goalLabel('futebol-americano', 3)).toBe('FIELD GOAL!');
    expect(goalLabel('futebol-americano', 2)).toBe('SAFETY!');
    expect(goalLabel('futebol-americano', 1)).toBe('+1');
  });

  it('says nothing where the score moves all the time, or did not go up', () => {
    expect(goalLabel('basquete', 3)).toBeNull();
    expect(goalLabel('futebol', 0)).toBeNull();
  });
});
