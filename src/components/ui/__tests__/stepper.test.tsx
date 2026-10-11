import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { LookProvider } from '@/theme/look';

import { Stepper } from '../stepper';

function Harness({ start, min, max, step, unit }: { start: number; min: number; max: number; step?: number; unit?: string }) {
  const [v, setV] = useState(start);
  return <Stepper label="Weight" value={v} onChange={setV} min={min} max={max} step={step} unit={unit} />;
}

const setup = async (props: React.ComponentProps<typeof Harness>) =>
  await render(
    <LookProvider>
      <Harness {...props} />
    </LookProvider>,
  );

const more = () => fireEvent.press(screen.getByRole('button', { name: 'More Weight' }));
const less = () => fireEvent.press(screen.getByRole('button', { name: 'Less Weight' }));

describe('Stepper', () => {
  it('moves by its step and shows the value with its unit', async () => {
    await setup({ start: 80, min: 30, max: 250, step: 0.5, unit: 'kg' });
    expect(screen.getByLabelText('Weight 80 kg')).toBeOnTheScreen();
    await more();
    await more();
    await more();
    expect(screen.getByLabelText('Weight 81.5 kg')).toBeOnTheScreen();
    await less();
    expect(screen.getByLabelText('Weight 81 kg')).toBeOnTheScreen();
  });

  it('keeps a decimal free of float noise', async () => {
    await setup({ start: 80.1, min: 30, max: 250, step: 0.1 });
    for (let i = 0; i < 3; i++) await more();
    expect(screen.getByLabelText('Weight 80.4')).toBeOnTheScreen();
  });

  it('stops at its ends and disables the button there', async () => {
    await setup({ start: 31, min: 30, max: 32, step: 1 });
    await less();
    await less();
    expect(screen.getByLabelText('Weight 30')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Less Weight' })).toBeDisabled();
    await more();
    await more();
    await more();
    expect(screen.getByLabelText('Weight 32')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'More Weight' })).toBeDisabled();
  });

  it('brings a value outside its range back inside on the first tap', async () => {
    await setup({ start: 300, min: 30, max: 250, step: 5 });
    expect(screen.getByRole('button', { name: 'More Weight' })).toBeDisabled();
    await less();
    expect(screen.getByLabelText('Weight 250')).toBeOnTheScreen();
  });
});
