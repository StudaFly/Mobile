import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { LifestyleSlider } from '../../../src/features/budget/components/LifestyleSlider';

describe('LifestyleSlider', () => {
  it('renders three accessible positions with the current one checked', () => {
    const { getByLabelText, getAllByRole } = render(<LifestyleSlider value="standard" onChange={jest.fn()} />);

    const group = getByLabelText('Style de vie');
    expect(group.props.accessibilityRole).toBe('radiogroup');
    const radios = getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(getByLabelText('Style de vie Standard').props.accessibilityState).toEqual({ checked: true, selected: true });
    expect(getByLabelText('Style de vie Économique').props.accessibilityState).toEqual({ checked: false, selected: false });
  });

  it('reports the chosen lifestyle', () => {
    const onChange = jest.fn();
    const { getByText } = render(<LifestyleSlider value="standard" onChange={onChange} />);

    fireEvent.press(getByText('Confort'));
    fireEvent.press(getByText('Économique'));

    expect(onChange.mock.calls).toEqual([['comfort'], ['economy']]);
  });
});
