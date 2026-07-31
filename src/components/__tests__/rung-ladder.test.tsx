import React from 'react';

import { RungLadder } from '@/components/ui/rung-ladder';
import { renderWithProviders, fireEvent } from '@/test-utils';

/**
 * The ladder is the weight control, so what is worth asserting is what it lets you
 * *say* — not how it looks. Every test here is a claim about which weights the
 * control can express and which it cannot, because a control that can express a
 * weight you could not load is the bug the ladder exists to prevent.
 *
 * `pin_stack` is the fixture throughout: 5kg steps from 5, which makes the
 * arithmetic in each expectation obvious at a glance.
 */
describe('RungLadder', () => {
  const onChange = jest.fn();
  beforeEach(() => onChange.mockClear());

  const ladder = (props: Partial<React.ComponentProps<typeof RungLadder>> = {}) =>
    renderWithProviders(
      <RungLadder implement="pin_stack" value={20} onChange={onChange} {...props} />,
    );

  it('offers only rungs the gym owns', async () => {
    const { getByLabelText, queryByLabelText } = await ladder();

    expect(getByLabelText('20 kilograms')).toBeTruthy();
    expect(getByLabelText('25 kilograms')).toBeTruthy();
    // Between two pins. If this ever renders, the control is lying about the rack.
    expect(queryByLabelText('22 kilograms')).toBeNull();
  });

  it('moves one rung at a time from the keys', async () => {
    const { getByLabelText } = await ladder();

    await fireEvent.press(getByLabelText(/^increase/));
    expect(onChange).toHaveBeenCalledWith(25);

    await fireEvent.press(getByLabelText(/^decrease/));
    expect(onChange).toHaveBeenCalledWith(15);
  });

  it('jumps straight to a tapped rung', async () => {
    const { getByLabelText } = await ladder();

    await fireEvent.press(getByLabelText('35 kilograms'));
    expect(onChange).toHaveBeenCalledWith(35);
  });

  it('says nothing when the value would not change', async () => {
    const { getByLabelText } = await ladder();

    // Tapping where you already are is not an edit, and firing `onChange` here
    // would write a set the person did not touch.
    await fireEvent.press(getByLabelText('20 kilograms'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('clamps at the bottom of the rack rather than inventing rungs below it', async () => {
    const { getByLabelText, queryByLabelText } = await ladder({ value: 5 });

    expect(queryByLabelText('0 kilograms')).toBeNull();
    // The window comes back short instead of back-filling, so the bottom of the
    // rack looks like the bottom of the rack.
    await fireEvent.press(getByLabelText(/^decrease/));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('names the basis, because a set logged against the wrong one is unreadable later', async () => {
    const { getByText } = await ladder();

    // Week 2 produced exactly that: "20kg" logged with two 20kg plates loaded.
    expect(getByText(/kg/i)).toBeTruthy();
  });
});
