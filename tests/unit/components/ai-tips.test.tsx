import React from 'react';
import { render } from '@testing-library/react-native';
import { SavingTipCard } from '../../../src/features/budget/components/SavingTipCard';
import { CulturalTipItem } from '../../../src/features/guide/components/CulturalTipItem';
import { AI_CONTENT_NOTICE, AiContentNotice } from '../../../src/features/guide/components/AiContentNotice';
import { DailyTipCard } from '../../../src/features/dashboard/components/DailyTipCard';

describe('SavingTipCard', () => {
  it('lists the saving tips', () => {
    const { getByText } = render(<SavingTipCard tips={['Cuisine maison', 'Carte jeune']} />);

    expect(getByText('💰 Conseils pour économiser')).toBeTruthy();
    expect(getByText('Cuisine maison')).toBeTruthy();
    expect(getByText('Carte jeune')).toBeTruthy();
  });

  it('renders nothing without tips', () => {
    expect(render(<SavingTipCard tips={[]} />).toJSON()).toBeNull();
  });
});

describe('CulturalTipItem', () => {
  it('shows the tip with an accessible label', () => {
    const { getByText, getByLabelText } = render(<CulturalTipItem tip="On dîne tard" />);

    expect(getByText('On dîne tard')).toBeTruthy();
    expect(getByLabelText('Conseil culturel : On dîne tard')).toBeTruthy();
  });
});

describe('AiContentNotice', () => {
  it.each([undefined, 'curated'] as const)('is hidden for %s content', (source) => {
    expect(render(<AiContentNotice source={source} />).toJSON()).toBeNull();
  });

  it.each(['mixed', 'ai'] as const)('is shown for %s content', (source) => {
    const { getByLabelText } = render(<AiContentNotice source={source} />);

    expect(getByLabelText(AI_CONTENT_NOTICE)).toBeTruthy();
  });
});

describe('DailyTipCard', () => {
  it('shows the tip of the day', () => {
    const { getByText, getByLabelText } = render(<DailyTipCard tip="Scanne ton passeport." />);

    expect(getByText('Conseil du jour')).toBeTruthy();
    expect(getByLabelText('Conseil du jour : Scanne ton passeport.')).toBeTruthy();
  });

  it.each([null, undefined, ''])('renders nothing for %p', (tip) => {
    expect(render(<DailyTipCard tip={tip} />).toJSON()).toBeNull();
  });
});
