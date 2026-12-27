import { Modal } from 'react-native';
import { act, fireEvent, render, screen } from '@/test/utils';
import { flamengo, palmeiras } from '@/test/fixtures';
import type { OfferChoice } from '../lib/offer';
import type { OfferData } from '../model/useOffer';
import { OfferScreen } from './OfferScreen';

const carioca: OfferChoice = {
  slug: 'carioca',
  label: 'Carioca',
  region: 'RJ',
  start: 'Começa qua, 13/01',
  clubs: [flamengo],
  moreClubs: 3,
  favorite: flamengo,
};
const paulista: OfferChoice = {
  slug: 'paulista',
  label: 'Paulista',
  region: 'SP',
  start: 'Começa sáb, 16/01',
  clubs: [palmeiras],
  moreClubs: 0,
  favorite: null,
};
const data: OfferData = {
  name: 'Estaduais',
  season: '2027',
  featured: [
    {
      slug: 'copa-do-brasil',
      name: 'Copa do Brasil',
      start: 'Começa ter, 05/01',
    },
  ],
  choices: [carioca, paulista],
};

function renderOffer(offer: OfferData = data) {
  const onAnswer = jest.fn();
  const onClose = jest.fn();
  render(
    <OfferScreen visible data={offer} onAnswer={onAnswer} onClose={onClose} />,
  );
  return { onAnswer, onClose };
}

describe('OfferScreen', () => {
  it('presents the season first, then the choice', () => {
    const { onAnswer } = renderOffer();
    expect(screen.getByText('Novidade · temporada 2027')).toBeTruthy();
    expect(screen.getByText('O futebol com mata-mata chegou')).toBeTruthy();
    expect(screen.getByText('No seu Futebol')).toBeTruthy();
    expect(screen.getByText('2 estaduais')).toBeTruthy();

    fireEvent.press(screen.getByTestId('offer-next'));
    expect(screen.getByText('Quais estaduais você quer ver?')).toBeTruthy();
    expect(screen.getByText('Seu time: Flamengo')).toBeTruthy();
    expect(screen.getByText('+3')).toBeTruthy();
    expect(screen.getByTestId('offer-carioca')).toBeChecked();

    fireEvent.press(screen.getByTestId('offer-paulista'));
    fireEvent.press(screen.getByText('Acompanhar 2'));
    expect(onAnswer).toHaveBeenCalledWith(['carioca', 'paulista']);
  });

  it('answers none from either step', () => {
    const { onAnswer } = renderOffer();
    fireEvent.press(screen.getByTestId('offer-dismiss'));
    expect(onAnswer).toHaveBeenLastCalledWith([]);

    fireEvent.press(screen.getByTestId('offer-next'));
    fireEvent.press(screen.getByTestId('offer-carioca'));
    expect(screen.queryByTestId('offer-follow')).toBeNull();
    fireEvent.press(screen.getByTestId('offer-none'));
    expect(onAnswer).toHaveBeenLastCalledWith([]);
  });

  it('goes back a step, then closes without an answer', () => {
    const { onAnswer, onClose } = renderOffer({
      ...data,
      featured: [],
      choices: [{ ...carioca, favorite: null, region: null }, paulista],
    });
    expect(screen.getByText('Os estaduais chegaram')).toBeTruthy();
    fireEvent.press(screen.getByTestId('offer-next'));
    expect(
      screen.getByText(
        'Marque os que quer ver. Dá para mudar depois em Configurações.',
      ),
    ).toBeTruthy();
    fireEvent.press(screen.getByTestId('offer-back'));
    expect(screen.getByTestId('offer-next')).toBeTruthy();

    // Android back: step 2 goes to step 1, step 1 closes for now.
    const back = () =>
      act(() => screen.UNSAFE_getByType(Modal).props.onRequestClose());
    fireEvent.press(screen.getByTestId('offer-next'));
    back();
    expect(screen.getByTestId('offer-next')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    back();
    expect(onClose).toHaveBeenCalled();
    expect(onAnswer).not.toHaveBeenCalled();
  });
});
