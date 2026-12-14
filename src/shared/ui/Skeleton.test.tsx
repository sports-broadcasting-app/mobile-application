import { render, screen } from '@/test/utils';
import { SkeletonList } from './Skeleton';

describe('SkeletonList', () => {
  it('stands in for the list while it loads, announced as loading', () => {
    render(<SkeletonList count={3} />);
    expect(screen.getByLabelText('Carregando os jogos')).toBeTruthy();
    expect(screen.getByTestId('skeleton-list')).toBeTruthy();
  });
});
